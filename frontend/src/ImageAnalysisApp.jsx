import React, { useState, useCallback, useEffect, useMemo } from 'react';
import { Camera, BarChart, Map, AlertTriangle, Loader, Image as ImageIcon } from 'lucide-react';

// Firebase Imports (Modified to use CDN URLs to resolve module resolution issues in some environments)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js';
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import { getFirestore, collection, addDoc, query, onSnapshot, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js';

// Use a placeholder key since the environment variables are not guaranteed
const apiKey = "";
const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`;

// --- Utility Functions ---

/**
 * Converts a file object to a base64 encoded string.
 * @param {File} file The image file to convert.
 * @returns {Promise<string>} The base64 data URL string.
 */
const fileToBase64 = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
            const base64Data = reader.result.split(',')[1];
            resolve(base64Data);
        };
        reader.onerror = error => reject(error);
        reader.readAsDataURL(file);
    });
};

/**
 * Custom hook for exponential backoff retry logic in fetch calls.
 */
const useRetryableFetch = () => {
    const fetchWithRetry = useCallback(async (url, options, maxRetries = 5) => {
        for (let attempt = 0; attempt < maxRetries; attempt++) {
            try {
                const response = await fetch(url, options);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                return response;
            } catch (error) {
                console.warn(`Fetch attempt ${attempt + 1} failed: ${error.message}`);
                if (attempt === maxRetries - 1) {
                    throw new Error('All fetch attempts failed after exponential backoff.');
                }
                const delay = Math.pow(2, attempt) * 1000 + Math.random() * 1000;
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
    }, []);
    return fetchWithRetry;
};


// --- Components ---

/**
 * Card component for displaying statistics.
 */
const StatCard = ({ title, value, icon: Icon, colorClass = 'text-blue-500' }) => (
    <div className="bg-white p-4 rounded-xl shadow-lg flex items-center justify-between transition hover:shadow-xl">
        <div>
            <p className="text-sm font-medium text-gray-500">{title}</p>
            <p className={`text-3xl font-bold ${colorClass}`}>{value}</p>
        </div>
        <Icon size={32} className={`opacity-70 ${colorClass}`} />
    </div>
);

/**
 * Component to display the results of the LLM analysis.
 */
const AnalysisResult = ({ analysis, error }) => {
    if (error) {
        return (
            <div className="p-4 bg-red-100 border-l-4 border-red-500 rounded-lg shadow-inner">
                <div className="flex items-center">
                    <AlertTriangle className="text-red-500 mr-2" size={20} />
                    <p className="font-semibold text-red-700">Analysis Error</p>
                </div>
                <p className="text-red-600 mt-1 text-sm">{error}</p>
            </div>
        );
    }

    if (!analysis) return null;

    return (
        <div className="bg-white p-6 rounded-xl shadow-xl space-y-4">
            <h3 className="text-xl font-bold text-gray-800 border-b pb-2">Analysis Results</h3>
            <p className="text-gray-600 whitespace-pre-wrap">{analysis.text}</p>
            {analysis.diagnosis && (
                <div className="p-3 bg-indigo-50 border-l-4 border-indigo-500 rounded-lg">
                    <p className="font-semibold text-indigo-700">Diagnosis: <span className="text-indigo-800 font-bold">{analysis.diagnosis}</span></p>
                </div>
            )}
        </div>
    );
};

/**
 * Component for the "Heatmap" visualization using a simple grid map simulation.
 */
const Heatmap = ({ predictionHistory }) => {
    // Generate mock location data based on history for visualization purposes
    const diseaseSeverity = useMemo(() => {
        return predictionHistory.map((p, index) => ({
            id: p.id || index,
            // Mock a severity score based on diagnosis (e.g., higher score for 'Severe')
            severity: (p.diagnosis || '').toLowerCase().includes('severe') ? 0.9 : 
                      (p.diagnosis || '').toLowerCase().includes('mild') ? 0.5 : 0.2,
            // Mock latitude and longitude slightly varied
            lat: 34.05 + (index * 0.05) % 1,
            lng: -118.25 + (index * 0.05) % 1,
            diagnosis: p.diagnosis || 'Unknown'
        }));
    }, [predictionHistory]);

    if (diseaseSeverity.length === 0) {
        return (
            <div className="bg-white p-6 rounded-xl shadow-xl h-64 flex items-center justify-center">
                <p className="text-gray-500">Analyze images to populate the monitoring map.</p>
            </div>
        );
    }

    // Simplified grid visualization for heatmap concept
    return (
        <div className="bg-white p-6 rounded-xl shadow-xl">
            <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                <Map size={20} className="mr-2 text-green-600" /> Disease Monitoring Map (Mock)
            </h3>
            <div className="h-64 w-full bg-gray-100 rounded-lg relative overflow-hidden">
                <div className="absolute inset-0 p-4">
                    {diseaseSeverity.map((point) => (
                        <div
                            key={point.id}
                            className="absolute w-4 h-4 rounded-full transition duration-300 transform hover:scale-150"
                            style={{
                                top: `${(point.lat % 1) * 80 + 10}%`, // Simple position based on mock lat
                                left: `${(point.lng % 1) * 80 + 10}%`, // Simple position based on mock lng
                                backgroundColor: `rgba(220, 38, 38, ${point.severity})`, // Red color based on severity
                                boxShadow: `0 0 10px 5px rgba(220, 38, 38, ${point.severity * 1.5})`,
                            }}
                            title={`Diagnosis: ${point.diagnosis}, Severity: ${(point.severity * 100).toFixed(0)}%`}
                        ></div>
                    ))}
                </div>
                <div className="absolute bottom-2 right-2 text-xs text-gray-700 bg-white/70 p-1 rounded">
                    {diseaseSeverity.length} Locations Monitored
                </div>
            </div>
        </div>
    );
};

/**
 * Component for the dashboard displaying charts and stats.
 */
const PredictionDashboard = ({ predictionHistory }) => {
    // Calculate statistics from history
    const stats = useMemo(() => {
        const counts = {};
        predictionHistory.forEach(p => {
            const key = p.diagnosis || 'Unknown';
            counts[key] = (counts[key] || 0) + 1;
        });

        const totalImages = predictionHistory.length;
        const totalDiseases = Object.keys(counts).length;

        return { totalImages, totalDiseases, counts };
    }, [predictionHistory]);

    const dataPoints = useMemo(() => {
        // Prepare data for the bar chart simulation
        return Object.entries(stats.counts).map(([diagnosis, count]) => ({
            diagnosis,
            count,
            percentage: (count / stats.totalImages) * 100,
            color: diagnosis.toLowerCase().includes('severe') ? 'bg-red-500' :
                   diagnosis.toLowerCase().includes('mild') ? 'bg-yellow-500' : 'bg-green-500',
        })).sort((a, b) => b.count - a.count); // Sort by count descending
    }, [stats.counts, stats.totalImages]);


    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-extrabold text-gray-900">Monitoring Dashboard</h2>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard 
                    title="Total Analyses" 
                    value={stats.totalImages} 
                    icon={Camera} 
                    colorClass="text-indigo-600"
                />
                <StatCard 
                    title="Disease Types Found" 
                    value={stats.totalDiseases} 
                    icon={AlertTriangle} 
                    colorClass="text-red-600"
                />
                <StatCard 
                    title="Highest Risk Found" 
                    value={dataPoints.length > 0 ? dataPoints[0].diagnosis : 'None'} 
                    icon={BarChart} 
                    colorClass="text-green-600"
                />
            </div>
            
            <div className="bg-white p-6 rounded-xl shadow-xl">
                <h3 className="text-xl font-bold text-gray-800 mb-4 flex items-center">
                    <BarChart size={20} className="mr-2 text-indigo-600" /> Diagnosis Breakdown
                </h3>
                {stats.totalImages === 0 ? (
                    <div className="text-center p-8 text-gray-500">
                        <p>Perform an analysis to see the chart here.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {dataPoints.map((data) => (
                            <div key={data.diagnosis} className="flex flex-col">
                                <div className="flex justify-between items-center mb-1">
                                    <span className="font-medium text-gray-700">{data.diagnosis} ({data.count})</span>
                                    <span className="text-sm font-semibold text-gray-600">{data.percentage.toFixed(1)}%</span>
                                </div>
                                <div className="w-full bg-gray-200 rounded-full h-3">
                                    <div 
                                        className={`h-3 rounded-full ${data.color} transition-all duration-500 ease-out`}
                                        style={{ width: `${data.percentage}%` }}
                                    ></div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
            
            <Heatmap predictionHistory={predictionHistory} />
        </div>
    );
};

// --- Main Application Component ---

const App = () => {
    const fetchWithRetry = useRetryableFetch();
    
    // Firebase and Auth state
    const [db, setDb] = useState(null);
    const [userId, setUserId] = useState(null);
    const [isAuthReady, setIsAuthReady] = useState(false);
    const [dbInitError, setDbInitError] = useState(null); // New state for config errors
    
    // UI state
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [isAnalysisRunning, setIsAnalysisRunning] = useState(false);
    
    // Result state
    const [analysisResult, setAnalysisResult] = useState(null);
    const [errorMessage, setErrorMessage] = useState(null);

    // History state (now powered by Firestore)
    const [predictionHistory, setPredictionHistory] = useState([]);


    // --- 1. Firebase Initialization and Authentication ---
    useEffect(() => {
        // Check for required global variables
        if (typeof __firebase_config === 'undefined') {
            const errorMsg = "Firebase config (__firebase_config) is missing from the environment. Database features are disabled.";
            console.error(errorMsg);
            setDbInitError(errorMsg); // Set the error state
            setIsAuthReady(true);
            return;
        }

        try {
            const firebaseConfig = JSON.parse(__firebase_config);
            const app = initializeApp(firebaseConfig);
            const firestoreDb = getFirestore(app);
            const firebaseAuth = getAuth(app);

            setDb(firestoreDb);
            setDbInitError(null); // Clear any previous error

            // Authentication function
            const signIn = async (token) => {
                try {
                    if (token) {
                        await signInWithCustomToken(firebaseAuth, token);
                    } else {
                        await signInAnonymously(firebaseAuth);
                    }
                } catch (error) {
                    console.error("Firebase Sign-in Failed:", error);
                    // Critical failure during sign-in
                    setDbInitError("Authentication failed. Check your token or security rules.");
                }
            };

            const authToken = typeof __initial_auth_token !== 'undefined' ? __initial_auth_token : null;
            signIn(authToken);

            // Auth State Listener to set user ID
            const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
                if (user) {
                    setUserId(user.uid);
                } else {
                    setUserId(null);
                }
                setIsAuthReady(true); // Signal that auth check is complete
            });

            return () => unsubscribe();
        } catch (e) {
            const errorMsg = "Failed to parse Firebase config. Check the JSON format.";
            console.error(errorMsg, e);
            setDbInitError(errorMsg); // Set error state on JSON parsing failure
            setIsAuthReady(true);
        }
    }, []);

    // --- 2. Firestore Real-time Data Fetching ---
    useEffect(() => {
        // Only run if the database is ready and there's no initialization error
        if (!db || !userId || !isAuthReady || dbInitError) return;

        const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
        
        // Private data path: /artifacts/{appId}/users/{userId}/predictions
        const historyCollectionRef = collection(db, 'artifacts', appId, 'users', userId, 'predictions');
        
        // Set up real-time listener (onSnapshot)
        const q = query(historyCollectionRef); 

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedHistory = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            // Sort by timestamp descending (newest first). Note: serverTimestamp() will be null for pending writes.
            // Sorting is done client-side as recommended.
            fetchedHistory.sort((a, b) => (b.timestamp?.seconds || 0) - (a.timestamp?.seconds || 0));

            setPredictionHistory(fetchedHistory);
        }, (error) => {
            console.error("Firestore subscription failed:", error);
        });

        return () => unsubscribe(); // Cleanup listener
    }, [db, userId, isAuthReady, dbInitError]); 


    const handleFileChange = (e) => {
        const file = e.target.files[0];
        if (file && file.type.startsWith('image/')) {
            setImageFile(file);
            setImagePreview(URL.createObjectURL(file));
            setAnalysisResult(null);
            setErrorMessage(null);
        } else {
            setImageFile(null);
            setImagePreview(null);
            setErrorMessage("Please select a valid image file.");
        }
    };

    const handleAnalyze = useCallback(async () => {
        if (!imageFile) {
            setErrorMessage("Please upload an image first.");
            return;
        }

        setIsAnalysisRunning(true);
        setAnalysisResult(null);
        setErrorMessage(null);

        try {
            const base64Image = await fileToBase64(imageFile);

            const userPrompt = "Analyze this image of plant foliage. Identify the plant and diagnose any potential diseases, pests, or nutritional deficiencies visible. Provide a concise overall diagnosis status (e.g., 'Healthy', 'Mild Disease', 'Severe Pest Infestation', 'Nutrient Deficient') and then a paragraph explaining the findings and suggesting a preliminary treatment. Format the response as JSON with two keys: 'diagnosis' (string) and 'text' (string).";
            
            const payload = {
                contents: [{ 
                    role: "user", 
                    parts: [
                        { text: userPrompt },
                        {
                            inlineData: {
                                mimeType: imageFile.type,
                                data: base64Image
                            }
                        }
                    ]
                }],
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: {
                        type: "OBJECT",
                        properties: {
                            "diagnosis": { "type": "STRING", description: "A one or two-word summary diagnosis (e.g., 'Healthy', 'Severe Blight')." },
                            "text": { "type": "STRING", description: "A detailed paragraph of findings and suggested treatment." }
                        },
                        required: ["diagnosis", "text"]
                    }
                }
            };
            
            const response = await fetchWithRetry(apiUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            const jsonText = result?.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!jsonText) {
                throw new Error("Received an empty or unexpected response from the API.");
            }

            const parsedResult = JSON.parse(jsonText);

            if (!parsedResult.diagnosis || !parsedResult.text) {
                throw new Error("LLM response did not contain the required 'diagnosis' and 'text' fields.");
            }

            setAnalysisResult(parsedResult);
            
            // --- Store Data in Firestore ---
            if (db && userId) {
                try {
                    const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';
                    const historyCollectionRef = collection(db, 'artifacts', appId, 'users', userId, 'predictions');

                    await addDoc(historyCollectionRef, {
                        ...parsedResult,
                        timestamp: serverTimestamp(), // Use server timestamp for reliable ordering
                        fileName: imageFile.name,
                    });
                } catch (dbError) {
                    console.error("Failed to save prediction to Firestore:", dbError);
                }
            } else if (!isAuthReady) {
                console.warn("Database save skipped: Authentication not yet ready.");
            } else {
                console.warn("Database save skipped: Database not initialized or user not authenticated.");
            }
            
        } catch (error) {
            console.error("Analysis failed:", error);
            setErrorMessage(error.message || "Failed to analyze image. Please try again.");
            setAnalysisResult(null);
        } finally {
            setIsAnalysisRunning(false);
        }
    }, [imageFile, fetchWithRetry, db, userId, isAuthReady]); // Added Firebase dependencies to useCallback

    return (
        <div className="min-h-screen bg-gray-50 font-sans p-4 md:p-8">
            <h1 className="text-4xl font-extrabold text-center text-green-700 mb-2">
                Plant Health Analyst
            </h1>
            <p className="text-center text-gray-600 mb-8">
                Diagnose plant diseases using AI vision and monitor health over time.
            </p>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
                {/* --- Column 1: Image Uploader & Results --- */}
                <div className="lg:col-span-1 space-y-8">
                    <div className="bg-white p-6 rounded-xl shadow-xl space-y-4">
                        <h2 className="text-2xl font-bold text-gray-800 flex items-center">
                            <ImageIcon className="mr-2 text-green-600" /> Image Upload
                        </h2>
                        
                        <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleFileChange} 
                            className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                        />

                        {imagePreview && (
                            <div className="mt-4 border border-gray-200 rounded-lg overflow-hidden">
                                <img src={imagePreview} alt="Preview" className="w-full h-auto object-cover max-h-64" />
                            </div>
                        )}

                        <button
                            onClick={handleAnalyze}
                            disabled={!imageFile || isAnalysisRunning || !isAuthReady || !!dbInitError}
                            className={`w-full py-3 px-4 rounded-full text-white font-semibold transition duration-300 shadow-lg flex items-center justify-center ${
                                isAnalysisRunning || !imageFile || !isAuthReady || dbInitError
                                    ? 'bg-gray-400 cursor-not-allowed'
                                    : 'bg-green-600 hover:bg-green-700 hover:shadow-xl'
                            }`}
                        >
                            {isAnalysisRunning ? (
                                <>
                                    <Loader size={20} className="animate-spin mr-2" />
                                    Analyzing...
                                </>
                            ) : dbInitError ? (
                                <>
                                    <AlertTriangle size={20} className="mr-2" />
                                    DB Error
                                </>
                            ) : !isAuthReady ? (
                                <>
                                    <Loader size={20} className="animate-spin mr-2" />
                                    Connecting to Database...
                                </>
                            ) : (
                                <>
                                    <Camera size={20} className="mr-2" />
                                    Analyze Health
                                </>
                            )}
                        </button>
                    </div>
                    
                    {/* Database Initialization Error Display */}
                    {dbInitError && (
                        <div className="p-4 bg-red-100 border-l-4 border-red-600 rounded-xl shadow-inner text-red-800 font-medium">
                            <p className="font-bold mb-1 flex items-center">
                                <AlertTriangle size={18} className="mr-2"/> Database Configuration Error
                            </p>
                            <p className="text-sm">{dbInitError}</p>
                            <p className="text-xs mt-2 italic">Dashboard and history features are temporarily unavailable.</p>
                        </div>
                    )}
                    
                    <AnalysisResult analysis={analysisResult} error={errorMessage} />
                    
                    <div className="bg-white p-4 rounded-xl shadow-lg">
                        <h3 className="text-xl font-bold text-gray-800 mb-3">Analysis History (Live from DB)</h3>
                        {dbInitError ? (
                             <p className="text-red-500 text-sm">Cannot load history due to configuration error.</p>
                        ) : predictionHistory.length === 0 ? (
                            <p className="text-gray-500 text-sm">{isAuthReady ? 'No analysis performed yet.' : 'Loading history...'}</p>
                        ) : (
                            <ul className="space-y-2 max-h-48 overflow-y-auto">
                                {predictionHistory.map((p) => (
                                    // Use Firestore document ID as key if available, fallback to timestamp/index
                                    <li key={p.id || p.timestamp?.seconds || Math.random()} className="p-2 bg-gray-50 rounded text-sm border-l-4 border-indigo-300 flex justify-between items-center">
                                        <span className="font-medium text-gray-700 truncate">{p.fileName || 'Analysis Result'}</span>
                                        <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                                            (p.diagnosis || '').toLowerCase().includes('severe') ? 'bg-red-200 text-red-800' :
                                            (p.diagnosis || '').toLowerCase().includes('mild') ? 'bg-yellow-200 text-yellow-800' :
                                            'bg-green-200 text-green-800'
                                        }`}>
                                            {p.diagnosis || 'Unknown'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    {userId && !dbInitError && (
                        <div className="p-3 bg-gray-100 rounded-xl text-xs text-gray-600 break-words">
                            Authenticated User ID: <span className="font-mono font-semibold">{userId}</span>
                        </div>
                    )}
                </div>

                {/* --- Column 2 & 3: Dashboard --- */}
                <div className="lg:col-span-2">
                    {dbInitError ? (
                        <div className="p-10 bg-red-50 rounded-xl shadow-xl flex items-center justify-center h-full min-h-[300px]">
                            <p className="text-red-600 font-semibold text-lg flex items-center">
                                <AlertTriangle size={24} className="mr-2"/> Dashboard unavailable due to configuration error.
                            </p>
                        </div>
                    ) : (
                        <PredictionDashboard predictionHistory={predictionHistory} />
                    )}
                </div>
            </div>
        </div>
    );
};

export default App;