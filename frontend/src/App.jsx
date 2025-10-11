import React, { useState, useEffect, useRef, useMemo } from 'react';

// --- 1. IMPORT LOCAL IMAGE ASSETS ---
// Assuming your images are in 'frontend/src/assets/images'
import logo from './assets/images/logo.png';
import farmer1 from './assets/images/farmer1.jpg';
import farmer2 from './assets/images/farmer2.jpg';
import farmer3 from './assets/images/farmer3.jpg';

const API_BASE_URL = 'http://127.0.0.1:5000'; 

// --- SLIDESHOW IMAGE ASSETS (Using imported files) ---
const SLIDESHOW_IMAGES = [
    { url: farmer1, caption: 'Instant Disease Diagnosis. Immediate Action.' },
    { url: farmer2, caption: 'Securing Food Supply with Geospatial AI.' },
    { url: farmer3, caption: 'Empowering Farmers. Protecting Africa\'s Harvest.' },
];


// --- DISEASE TREATMENT LOOKUP (Omitted for brevity, assuming it's still here) ---
const DISEASE_TREATMENTS = { /* ... (your original treatments object) ... */
    'Apple_scab': 'Apply approved fungicide sprays (e.g., Captan) during the budding stage. Rake and destroy infected leaves.',
    'Apple_Black_rot': 'Prune out dead wood and cankers during winter. Apply protective fungicides starting at green tip.',
    'Apple_Cedar_apple_rust': 'Apply fungicides containing myclobutanil or propiconazole. Remove cedar trees within a few miles if possible.',
    'Apple_healthy': 'Continue standard care and monitoring.',
    'Blueberry_healthy': 'Continue standard care and monitoring.',
    'Cherry(including_sour)_Powdery_mildew': 'Apply sulfur or potassium bicarbonate fungicide. Improve air circulation through pruning.',
    'Cherry(including_sour)_healthy': 'Continue standard care and monitoring.',
    'Corn(maize)_Cercospora_leaf_spot Gray_leaf_spot': 'Use resistant corn hybrids. Apply fungicide applications during the late vegetative stage.',
    'Corn(maize)_Common_rust_': 'Use resistant hybrids. Fungicides (e.g., triazole) may be necessary for severe cases.',
    'Corn(maize)_Northern_Leaf_Blight': 'Use resistant varieties. Apply fungicides if the disease progresses rapidly before the dough stage.',
    'Corn(maize)_healthy': 'Continue standard care and monitoring.',
    'Grape_Black_rot': 'Apply fungicides (e.g., Mancozeb) from bud break until bloom. Remove mummified berries from the vineyard.',
    'Grape_Esca(Black_Measles)': 'Prune affected wood. Use fungicidal paints on large pruning wounds to prevent infection.',
    'Grape_Leaf_blight(Isariopsis_leaf_spot)': 'Apply protective fungicides early in the season. Improve air flow.', 
    'Grape_healthy': 'Continue standard care and monitoring.',
    'Orange_Haunglongbing(Citrus_greening)': 'No cure. Management involves removing infected trees, controlling the citrus psyllid vector with insecticides, and using certified clean nursery stock.',
    'Peach_Bacterial_spot': 'Apply copper sprays during dormancy. Use highly resistant cultivars.',
    'Peach_healthy': 'Continue standard care and monitoring.',
    'Pepper,_bell_Bacterial_spot': 'Use disease-free seeds and transplants. Apply copper fungicides combined with mancozeb.',
    'Pepper,_bell_healthy': 'Continue standard care and monitoring.',
    'Potato_Early_blight': 'Apply protective fungicide sprays (e.g., Chlorothalonil) before disease onset. Practice crop rotation.',
    'Potato_Late_blight': 'Immediately apply fungicides containing mefenoxam or metalaxil. Destroy infected volunteer plants.',
    'Potato_healthy': 'Continue standard care and monitoring.',
    'Raspberry_healthy': 'Continue standard care and monitoring.',
    'Soybean_healthy': 'Continue standard care and monitoring.',
    'Squash_Powdery_mildew': 'Apply sulfur or neem oil. Use resistant varieties and avoid overhead watering.',
    'Strawberry_Leaf_scorch': 'Apply broad-spectrum fungicides. Renovate beds immediately after harvest.',
    'Strawberry_healthy': 'Continue standard care and monitoring.',
    'Tomato_Bacterial_spot': 'Apply copper bactericides. Remove and destroy infected plants.',
    'Tomato_Early_blight': 'Apply protective fungicides like chlorothalonil. Remove lower yellowing leaves.',
    'Tomato_Late_blight': 'Immediately apply strong systemic fungicides. This is highly aggressive—scout and spray often.',
    'Tomato_Leaf_Mold': 'Improve air circulation. Apply fungicides containing chlorothalonil or copper.',
    'Tomato_Septoria_leaf_spot': 'Apply fungicides (e.g., chlorothalonil). Mulch under plants to reduce soil splash.',
    'Tomato_Spider_mites Two-spotted_spider_mite': 'Apply horticultural oil or insecticidal soap. Release predatory mites in greenhouses.',
    'Tomato_Target_Spot': 'Apply fungicides like azoxystrobin. Practice 3-year crop rotation.',
    'Tomato_Tomato_mosaic_virus': 'No chemical control. Immediately remove and destroy infected plants. Clean hands and tools regularly.',
    'Tomato_Tomato_Yellow_Leaf_Curl_Virus': 'No cure. Control the whitefly vector using insecticide. Use resistant varieties and reflective mulch.',
    'Tomato_healthy': 'Continue standard care and monitoring.'
};

// Default map center (Central Africa)
const DEFAULT_CENTER = [0.0, 20.0]; 
const DEFAULT_ZOOM = 2;

// --- Custom Leaflet Icons and MapDisplay (Omitted for brevity, assuming they are still here) ---
// ... (Your original getIcon, CAPTURED_LOCATION_ICON, and MapDisplay components) ...
// (MapDisplay, getIcon, CAPTURED_LOCATION_ICON remain unchanged from previous revision)
// ...

// --- Custom Leaflet Icon for Logged Data ---
const getIcon = (L, disease) => {
    // Determine color based on health status
    const isHealthy = disease.toLowerCase().includes('healthy');
    const color = isHealthy ? 'green' : 'red';
    
    // Create an SVG icon for a simple, round marker
    const svgIcon = L.divIcon({
        className: 'custom-div-icon',
        html: `<div style="background-color: ${color}; width: 15px; height: 15px; border-radius: 50%; border: 3px solid white; box-shadow: 0 0 5px rgba(0,0,0,0.5);"></div>`,
        iconSize: [21, 21],
        iconAnchor: [10.5, 10.5],
        popupAnchor: [0, -10],
    });
    return svgIcon;
};

// --- Custom Leaflet Icon for CAPTURED Location (Blue Pointer) ---
const CAPTURED_LOCATION_ICON = (L) => {
    return L.divIcon({
        className: 'captured-location-icon',
        html: `<div style="background-color: #2c80bd; width: 18px; height: 18px; border-radius: 50%; border: 4px solid white; box-shadow: 0 0 8px #2c80bd;"></div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
    });
}


// --- Vanilla Leaflet Map Component (Kept for completeness, no logic change) ---
const MapDisplay = ({ logData, latestLocation }) => {
    const mapRef = useRef(null);
    const markersRef = useRef([]);
    const tempMarkerRef = useRef(null); 
    const leafletLoaded = useRef(false);

    const initializeMap = (L) => { /* ... map initialization logic ... */
        if (!L || leafletLoaded.current) return;
        L.Icon.Default.imagePath = 'https://unpkg.com/leaflet@1.7.1/dist/images/';

        let initialCenter = DEFAULT_CENTER;
        let initialZoom = DEFAULT_ZOOM;

        const lastReport = logData[logData.length - 1];

        if (latestLocation) {
            initialCenter = [latestLocation.latitude, latestLocation.longitude];
            initialZoom = 10;
        } else if (lastReport) {
            initialCenter = [lastReport.latitude, lastReport.longitude];
            initialZoom = 5;
        }

        if (!mapRef.current) {
            mapRef.current = L.map('leaflet-map-container', { 
                scrollWheelZoom: false 
            }).setView(initialCenter, initialZoom);

            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors'
            }).addTo(mapRef.current);
            
            leafletLoaded.current = true;
        }
    };

    useEffect(() => { /* ... script loading logic ... */
        const scriptUrl = 'https://unpkg.com/leaflet@1.7.1/dist/leaflet.js';
        const cssUrl = 'https://unpkg.com/leaflet@1.7.1/dist/leaflet.css';
        const loadScript = (url, callback) => {
            if (window.L) return callback(window.L);
            const script = document.createElement('script');
            script.src = url;
            script.onload = () => callback(window.L);
            document.head.appendChild(script);
        };
        const loadCSS = (url) => {
            if (document.querySelector(`link[href="${url}"]`)) return;
            const link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = url;
            document.head.appendChild(link);
        };

        loadCSS(cssUrl);
        loadScript(scriptUrl, (L) => {
            if (!L) return console.error("Leaflet failed to load.");
            initializeMap(L);
        });
    }, []);

    useEffect(() => { /* ... persistent marker logic ... */
        if (!mapRef.current || !window.L) return;
        const L = window.L;
        markersRef.current.forEach(marker => {
            mapRef.current.removeLayer(marker);
        });
        markersRef.current = [];
        logData.forEach(data => {
            const icon = getIcon(L, data.disease); 
            const marker = L.marker([data.latitude, data.longitude], { icon })
                .bindPopup(`
                    <strong style="color: ${data.disease.toLowerCase().includes('healthy') ? '#1a7f37' : '#d9534f'};">${data.disease}</strong><br/>
                    <strong>Crop:</strong> ${data.cropType}<br/>
                    <strong>Reported:</strong> ${new Date(data.timestamp).toLocaleDateString()}
                `)
                .addTo(mapRef.current);
            markersRef.current.push(marker);
        });
        if (logData.length > 0 && !latestLocation) {
             const lastReport = logData[logData.length - 1];
             mapRef.current.flyTo([lastReport.latitude, lastReport.longitude], 10, {
                 duration: 1.5 
             });
         }
    }, [logData, latestLocation]); 

    useEffect(() => { /* ... temporary marker logic ... */
        if (!mapRef.current || !window.L) return;
        const L = window.L;
        if (tempMarkerRef.current) {
            mapRef.current.removeLayer(tempMarkerRef.current);
            tempMarkerRef.current = null;
        }

        if (latestLocation) {
            const icon = CAPTURED_LOCATION_ICON(L);
            const latLng = [latestLocation.latitude, latestLocation.longitude];
            
            tempMarkerRef.current = L.marker(latLng, { icon })
                .bindPopup(`
                    <strong style="color: #2c80bd;">Current Report Location</strong><br/>
                    Lat: ${latestLocation.latitude.toFixed(4)}<br/>
                    Lng: ${latestLocation.longitude.toFixed(4)}
                `)
                .addTo(mapRef.current)
                .openPopup(); 
                
            mapRef.current.flyTo(latLng, 12, {
                duration: 1.5
            });
        }
    }, [latestLocation]);


    return (
        <div 
            id="leaflet-map-container" 
            style={{ 
                height: '400px', 
                width: '100%', 
                borderRadius: '8px', 
                overflow: 'hidden',
                backgroundColor: '#e6e6e6' 
            }}
        />
    );
};


// --- Chart Display Component and Dashboard Page (Omitted for brevity, assuming they are still here) ---
// ... (DashboardCharts and DashboardPage remain largely unchanged) ...
// ...

// --- Chart Display Component (Handles all three charts) ---
const DashboardCharts = ({ logData }) => {
    const barChartRef = useRef(null);
    const pieChartRef = useRef(null);
    const lineChartRef = useRef(null);
    const chartInstances = useRef({});

    // Helper to get day name from date (for line chart labels)
    const getDayName = (dateStr) => {
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', { weekday: 'short' });
    };

    // --- Data Preparation Functions ---

    // 1. Bar Chart Data (Reports by Crop Type)
    const prepareBarChartData = useMemo(() => {
        const cropCounts = {};
        logData.forEach(entry => {
            const crop = entry.cropType.trim();
            cropCounts[crop] = (cropCounts[crop] || 0) + 1;
        });
        return { 
            labels: Object.keys(cropCounts), 
            dataPoints: Object.values(cropCounts),
            title: 'Reports by Crop Type' 
        };
    }, [logData]);

    // 2. Pie Chart Data (Healthy vs. Diseased)
    const preparePieChartData = useMemo(() => {
        let healthyCount = 0;
        let diseasedCount = 0;

        logData.forEach(entry => {
            // Simple check to determine if the report is 'healthy'
            if (entry.disease.toLowerCase().includes('healthy')) {
                healthyCount++;
            } else {
                diseasedCount++;
            }
        });

        return { 
            labels: ['Healthy', 'Diseased'], 
            dataPoints: [healthyCount, diseasedCount],
            title: 'Healthy vs. Diseased Reports' 
        };
    }, [logData]);

    // 3. Line Chart Data (Reports Trend over the last 7 days)
    const prepareLineChartData = useMemo(() => {
        const dailyCounts = {};
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 6); // Look back 7 days total

        // Initialize counts for the last 7 days
        const dates = [];
        for (let i = 0; i < 7; i++) {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            const dateStr = d.toISOString().split('T')[0];
            dailyCounts[dateStr] = 0;
            dates.push(dateStr);
        }
        
        // Count reports within the last 7 days
        logData.forEach(entry => {
            const entryDate = new Date(entry.timestamp);
            const dateStr = entryDate.toISOString().split('T')[0];
            
            if (entryDate >= oneWeekAgo && dailyCounts.hasOwnProperty(dateStr)) {
                dailyCounts[dateStr]++;
            }
        });

        const labels = dates.map(getDayName);
        const dataPoints = dates.map(dateStr => dailyCounts[dateStr]);

        return { 
            labels, 
            dataPoints,
            title: 'Daily Report Trend (Last 7 Days)'
        };
    }, [logData]);


    useEffect(() => {
        const scriptUrl = 'https://cdn.jsdelivr.net/npm/chart.js@3.7.1/dist/chart.min.js';

        // Load Chart.js script
        const loadScript = (url, callback) => {
            if (window.Chart) return callback(window.Chart);
            const script = document.createElement('script');
            script.src = url;
            script.onload = () => callback(window.Chart);
            document.head.appendChild(script);
        };

        loadScript(scriptUrl, (Chart) => {
            if (!Chart) {
                console.error("Chart.js failed to load.");
                return;
            }
            
            // Cleanup function to destroy all charts
            const destroyCharts = () => {
                Object.values(chartInstances.current).forEach(chart => chart.destroy());
                chartInstances.current = {};
            };
            
            destroyCharts(); // Destroy before creating new ones

            // --- 1. Bar Chart (Reports by Crop Type) ---
            if (barChartRef.current) {
                chartInstances.current.bar = new Chart(barChartRef.current, {
                    type: 'bar',
                    data: {
                        labels: prepareBarChartData.labels,
                        datasets: [{
                            label: prepareBarChartData.title,
                            data: prepareBarChartData.dataPoints,
                            backgroundColor: 'rgba(26, 127, 55, 0.8)', // Primary color
                            borderColor: '#125c27',
                            borderWidth: 1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: { y: { beginAtZero: true, precision: 0 } },
                        plugins: {
                            legend: { display: false },
                            title: { display: true, text: prepareBarChartData.title }
                        }
                    }
                });
            }

            // --- 2. Pie Chart (Healthy vs. Diseased) ---
            if (pieChartRef.current) {
                chartInstances.current.pie = new Chart(pieChartRef.current, {
                    type: 'pie',
                    data: {
                        labels: preparePieChartData.labels,
                        datasets: [{
                            label: 'Report Status',
                            data: preparePieChartData.dataPoints,
                            backgroundColor: [
                                'rgba(26, 127, 55, 0.8)', // Success/Healthy Green
                                'rgba(217, 83, 79, 0.8)', // Error/Diseased Red
                            ],
                            borderColor: '#fff',
                            borderWidth: 2
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: {
                            title: { display: true, text: preparePieChartData.title }
                        }
                    }
                });
            }

            // --- 3. Line Chart (Daily Report Trend) ---
            if (lineChartRef.current) {
                chartInstances.current.line = new Chart(lineChartRef.current, {
                    type: 'line',
                    data: {
                        labels: prepareLineChartData.labels,
                        datasets: [{
                            label: 'Reports',
                            data: prepareLineChartData.dataPoints,
                            borderColor: '#2c80bd', // Blue for trend
                            backgroundColor: 'rgba(44, 128, 189, 0.2)',
                            tension: 0.4,
                            fill: true,
                            pointRadius: 5,
                            pointHoverRadius: 7,
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: { y: { beginAtZero: true, precision: 0 } },
                        plugins: {
                            legend: { display: false },
                            title: { display: true, text: prepareLineChartData.title }
                        }
                    }
                });
            }

            return destroyCharts; // Cleanup
        });
    }, [prepareBarChartData, preparePieChartData, prepareLineChartData]); // Re-draw charts when data changes

    return (
        <div className="chart-grid">
            <div className="chart-card" style={{ height: '300px' }}><canvas ref={barChartRef}></canvas></div>
            <div className="chart-card" style={{ height: '300px' }}><canvas ref={pieChartRef}></canvas></div>
            <div className="chart-card" style={{ height: '300px' }}><canvas ref={lineChartRef}></canvas></div>
        </div>
    );
};

// --- Dashboard Page (Map and Charts) ---
const DashboardPage = ({ logData }) => (
    <div className="dashboard-container">
        <div className="card map-card" style={{ marginBottom: '25px' }}>
            <h2>Global Disease Surveillance Map</h2>
            <MapDisplay logData={logData} latestLocation={null} />
            <p className='map-note'>Green dots indicate healthy reports; Red dots indicate diseased reports.</p>
        </div>
        
        <div className="card" style={{ padding: '0 25px 25px 25px' }}>
             <h2>Report Analytics</h2>
             <DashboardCharts logData={logData} />
        </div>
    </div>
);


// --- UPDATED COMPONENT: Image Slideshow with Eye-Catching Text ---
const ImageSlideshow = ({ images }) => {
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        const interval = setInterval(() => {
            setCurrentIndex(prevIndex => (prevIndex + 1) % images.length);
        }, 5000); // Change image every 5 seconds

        return () => clearInterval(interval);
    }, [images.length]);

    // Get the caption for the current image
    const currentCaption = images[currentIndex].caption;

    return (
        <div className="slideshow-container">
            {images.map((img, index) => (
                <img
                    key={index}
                    src={img.url}
                    alt={`African Farmer ${index + 1}`}
                    className={`slideshow-image ${index === currentIndex ? 'active' : ''}`}
                />
            ))}
            
            {/* The Shadow Layer and Text Overlay */}
            <div className="slideshow-overlay">
                <div className="overlay-text-content">
                    <h1 className="project-title">CROP GUARDIAN: AI FOR FOOD SECURITY</h1>
                    <p className="project-tagline">{currentCaption}</p>
                    <p className="project-subtext">
                        **The Future of Farming is Smart.** Our platform uses cutting-edge Machine Learning and real-time geospatial data to transform crop disease management across the continent. Minimize loss, maximize yield.
                    </p>
                    <button className="get-started-button" onClick={() => { /* Scroll to form or add navigation logic */ }}>
                        Start Rapid AI Diagnosis &rarr;
                    </button>
                </div>
            </div>
        </div>
    );
};

// --- COMPONENT: Prediction Form (Omitted for brevity, assuming it's still here) ---
const PredictionForm = ({ 
    file, handleFileChange, cropType, setCropType, 
    capturedLocation, handleLocationCapture, handleSubmit, 
    loading, error, prediction, getTreatment, getIdentifiedStatus, imagePreviewUrl 
}) => {
    
    const status = prediction ? getIdentifiedStatus(prediction.prediction) : null;
    const statusColor = status === 'Healthy' ? 'var(--color-success)' : status === 'Diseased' ? 'var(--color-error)' : 'var(--color-text)';

    return (
        <div className="form-and-map-grid">
            {/* Left Column: Image Upload & Prediction Form */}
            <div className="card">
                <h2>1. Rapid Diagnosis: Upload & Identify</h2>
                <form onSubmit={handleSubmit}>
                    {/* 1. Image Upload and Preview */}
                    <div className="input-group">
                        <label htmlFor="file-upload">Upload Leaf Image</label>
                        <input id="file-upload" type="file" accept="image/*" onChange={handleFileChange} required />
                    </div>

                    {imagePreviewUrl && (
                        <div className="image-preview-container">
                            <img src={imagePreviewUrl} alt="Preview" className="image-preview" />
                        </div>
                    )}
                    
                    {/* 2. Crop Type */}
                    <div className="input-group">
                        <label htmlFor="crop-type">Crop Type (e.g., Tomato, Apple)</label>
                        <input 
                            id="crop-type"
                            type="text" 
                            value={cropType} 
                            onChange={(e) => setCropType(e.target.value)} 
                            placeholder="e.g., Tomato" 
                            required
                        />
                    </div>
                    
                    {/* 3. Location Capture */}
                    <div className="input-group">
                        <label>Geospatial Tagging</label>
                        <div className="location-group">
                            <button 
                                type="button" 
                                onClick={handleLocationCapture} 
                                disabled={loading}
                                style={{
                                    backgroundColor: capturedLocation ? 'var(--color-success)' : 'var(--color-primary)'
                                }}
                            >
                                {loading ? 'Capturing...' : capturedLocation ? `Location Captured! (${capturedLocation.latitude.toFixed(2)}, ${capturedLocation.longitude.toFixed(2)})` : 'Capture GPS Location'}
                            </button>
                            <p style={{margin: '0', fontSize: '0.85em', color: capturedLocation ? 'var(--color-primary)' : '#999'}}>
                                {capturedLocation ? 'Location ready for submission.' : 'Click to capture current GPS coordinates.'}
                            </p>
                        </div>
                    </div>

                    {/* Submit Button */}
                    <button type="submit" disabled={!file || !capturedLocation || !cropType || loading}>
                        {loading ? 'Analyzing...' : 'Analyze & Report Disease'}
                    </button>
                </form>

                {/* Error & Success Messages */}
                {error && <div className="error-message">🚨 {error}</div>}
                {prediction && !loading && (
                    <div className="prediction-result-card">
                        <h3>Analysis Complete!</h3>
                        <p><strong>Crop Reported:</strong> {prediction.cropType}</p>
                        <p><strong>Predicted Disease:</strong> <strong style={{ color: statusColor }}>{prediction.prediction} ({status})</strong></p>
                        <div className="treatment-box">
                            <h4>Recommended Action Plan:</h4>
                            <p>{getTreatment(prediction.prediction)}</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Right Column: Map for New Report Location */}
            <div className="card map-card">
                <h2>2. Verify Location on Map</h2>
                <MapDisplay logData={[]} latestLocation={capturedLocation} />
                <p className='map-note'>The blue marker shows the captured GPS location. Submit the form to log this data point for community surveillance.</p>
            </div>
        </div>
    );
}


// --- UPDATED COMPONENT: Landing/Home Page with Impactful Text ---
const LandingPage = (props) => (
    <>
        <ImageSlideshow images={SLIDESHOW_IMAGES} />

        <div className="about-us-container card">
            <h2>Our Mission: Revolutionizing African Agriculture</h2>
            <p>
                **Crop Guardian** is not just an application; it is a vital public utility for climate-resilient farming. We harness **advanced Machine Learning models** to instantly identify over 30 common crop diseases from a simple leaf photograph.
            </p>
            <p>
                **Impact Driven:** By providing **immediate, geo-tagged disease diagnostics** and **context-specific treatment recommendations**, Crop Guard drastically reduces crop loss, minimizes misuse of pesticides, and boosts local farmer incomes.
            </p>
            <p>
                **Geospatial Surveillance:** Every report contributes to a real-time, regional disease map, enabling policymakers and agricultural experts to preempt outbreaks before they become epidemics. **Join the front line of food security in Africa.**
            </p>
        </div>
        
        <PredictionForm {...props} />
    </>
);

// --- UPDATED APPLICATION HEADER with "Crop Guard" Branding ---
const Header = ({ setPage }) => (
    <header className="app-header">
        <div className="logo-container" onClick={() => setPage('home')}>
            <img src={logo} alt="Crop Guard Logo" className="app-logo" />
            <h1 className="app-title">Crop Guard</h1>
        </div>
        <nav className="nav-menu">
            <a href="#" onClick={() => setPage('home')} className="nav-link">Home</a>
            <a href="#" onClick={() => setPage('dashboard')} className="nav-link dashboard-link">Dashboard 📈</a>
        </nav>
    </header>
);


function App() {
    const [page, setPage] = useState('home'); 
    const [file, setFile] = useState(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState(null);
    const [prediction, setPrediction] = useState(null);
    const [capturedLocation, setCapturedLocation] = useState(null); 
    const [cropType, setCropType] = useState(''); 
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    
    // Placeholder Data for Dashboard Map and Charts
    const [loggedData, setLoggedData] = useState([
        { latitude: 2.00, longitude: 20.00, disease: "Tomato_healthy", cropType: "Tomato", timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
        { latitude: 5.50, longitude: 25.00, disease: "Potato_Late_blight", cropType: "Potato", timestamp: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
        { latitude: -1.0, longitude: 15.00, disease: "Corn(maize)_healthy", cropType: "Maize", timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
        { latitude: 10.0, longitude: 30.00, disease: "Tomato_Bacterial_spot", cropType: "Tomato", timestamp: new Date().toISOString() },
        { latitude: 12.0, longitude: 32.00, disease: "Apple_scab", cropType: "Apple", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
        { latitude: 14.0, longitude: 30.00, disease: "Tomato_healthy", cropType: "Tomato", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString() },
        { latitude: 15.0, longitude: 33.00, disease: "Grape_Black_rot", cropType: "Grape", timestamp: new Date().toISOString() },
    ]);

    // Helper to determine if the crop is healthy or diseased
    const getIdentifiedStatus = (diseaseLabel) => {
        return diseaseLabel.toLowerCase().includes('healthy') ? 'Healthy' : 'Diseased';
    };

    // Function to get the treatment based on the prediction
    const getTreatment = (diseaseLabel) => {
        return DISEASE_TREATMENTS[diseaseLabel] || 'Treatment information not available for this specific disease.';
    };
    
    // --- FILE CHANGE HANDLER with PREVIEW ---
    const handleFileChange = (e) => {
        const selectedFile = e.target.files[0];
        
        if (imagePreviewUrl) {
            URL.revokeObjectURL(imagePreviewUrl);
        }

        setFile(selectedFile);
        
        if (selectedFile) {
            const url = URL.createObjectURL(selectedFile);
            setImagePreviewUrl(url);
        } else {
            setImagePreviewUrl(null);
        }
    };


    // --- 1. GEOLOCATION HANDLER (IMPROVED RELIABILITY) ---
    const handleLocationCapture = () => {
        if (navigator.geolocation) {
            setLoading(true);
            setCapturedLocation(null); 
            
            const options = {
                enableHighAccuracy: true, 
                timeout: 8000, 
                maximumAge: 0 
            };
            
            navigator.geolocation.getCurrentPosition(
                (position) => {
                    const { latitude, longitude } = position.coords;
                    setCapturedLocation({ latitude, longitude }); 
                    setLoading(false);
                    setError(null);
                },
                (locError) => {
                    setError(`Geolocation Error Code ${locError.code}: ${locError.message}. Please check your system/browser location settings.`);
                    setLoading(false);
                    setCapturedLocation(null);
                },
                options 
            );
        } else {
            setError("Geolocation is not supported by this browser.");
            setCapturedLocation(null);
        }
    };

    // --- 2. IMAGE UPLOAD & API CALL ---
    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!file || !capturedLocation || !cropType) {
            setError("Please select an image, capture location, and specify crop type.");
            return;
        }

        setLoading(true);
        setError(null);
        setPrediction(null);

        const formData = new FormData();
        formData.append('file', file);

        try {
            // 1. Send image to prediction API
            const predictResponse = await fetch(`${API_BASE_URL}/predict`, {
                method: 'POST',
                body: formData,
            });

            const predictData = await predictResponse.json();
            
            if (predictResponse.ok && predictData.success) {
                // Store prediction result, including the user-supplied cropType
                const newPrediction = { 
                    ...predictData, 
                    cropType: cropType 
                };
                setPrediction(newPrediction);

                // 2. Send data to log API (including location)
                const logEntry = {
                    disease: predictData.prediction,
                    latitude: capturedLocation.latitude,
                    longitude: capturedLocation.longitude,
                    cropType: cropType,
                    timestamp: new Date().toISOString()
                };
                
                // --- API Call to Log (Simulated) ---
                // await fetch(`${API_BASE_URL}/log`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(logEntry) });
                await new Promise(resolve => setTimeout(resolve, 500)); 

                // Update the local map data AND chart data with the new entry immediately
                setLoggedData(prevData => [...prevData, logEntry]);

                // Clear temporary location marker after successful log
                setCapturedLocation(null);


            } else {
                setError(predictData.error || "Prediction failed. Check your Python backend logs.");
            }
        } catch (apiError) {
            setError(`Network error: Could not connect to the backend API.`);
            console.error(apiError);
        } finally {
            setLoading(false);
        }
    };


    return (
        <>
            {/* --- INLINED CSS (MODERN & RESPONSIVE) --- */}
            <style>
                {`
                @import url('https://fonts.googleapis.com/css2?family=Inter:wght@100..900&family=Montserrat:wght@700;900&display=swap');
                
                :root {
                    --color-primary: #1a7f37; /* Strong Green */
                    --color-secondary: #f0f4f8; /* Light Background */
                    --color-text: #333;
                    --color-light-gray: #e0e0e0;
                    --color-white: #ffffff;
                    --color-shadow: rgba(0, 0, 0, 0.1);
                    --color-error: #d9534f;
                    --color-success: #5cb85c;
                    --color-accent: #2c80bd; /* Blue Accent for CTAs/Titles */
                }

                body {
                    background-color: var(--color-secondary);
                    font-family: 'Inter', sans-serif;
                    color: var(--color-text);
                    margin: 0;
                }
                
                .app-container {
                    max-width: 1400px;
                    margin: 0 auto;
                    padding: 20px;
                }

                /* --- Header Styling --- */
                .app-header {
                    background-color: var(--color-white);
                    box-shadow: 0 4px 8px rgba(0,0,0,0.05);
                    padding: 15px 30px;
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    border-bottom: 4px solid var(--color-primary); /* Thicker green line */
                }

                .logo-container {
                    display: flex;
                    align-items: center;
                    cursor: pointer;
                }
                
                .app-logo {
                    width: 45px; 
                    height: 45px;
                    margin-right: 12px;
                }

                .app-title {
                    color: var(--color-primary);
                    font-size: 2em; /* Slightly larger title */
                    margin: 0;
                    font-weight: 800; /* Bolder font */
                    font-family: 'Montserrat', sans-serif;
                }
                
                .nav-menu a {
                    margin-left: 20px;
                    text-decoration: none;
                    color: var(--color-text);
                    font-weight: 600; 
                    padding: 10px 18px; /* Bigger nav links */
                    border-radius: 8px;
                    transition: background-color 0.3s, color 0.3s;
                }

                .nav-menu a:hover {
                    background-color: var(--color-light-gray);
                }
                
                .nav-menu .dashboard-link {
                    color: var(--color-accent);
                    border: 2px solid var(--color-accent);
                }

                .nav-menu .dashboard-link:hover {
                    background-color: var(--color-accent);
                    color: var(--color-white);
                }
                
                /* --- SLIDESHOW STYLES --- */
                .slideshow-container {
                    position: relative;
                    width: 100%;
                    height: 450px; /* Increased height for impact */
                    overflow: hidden;
                    border-radius: 15px; /* More rounded corners */
                    margin-bottom: 30px;
                    box-shadow: 0 10px 25px rgba(0,0,0,0.2); /* Stronger shadow */
                }

                .slideshow-image {
                    width: 100%;
                    height: 100%;
                    object-fit: cover;
                    position: absolute;
                    top: 0;
                    left: 0;
                    opacity: 0;
                    transition: opacity 1.8s ease-in-out; /* Slower, smoother transition */
                }

                .slideshow-image.active {
                    opacity: 1;
                }

                /* --- SLIDESHOW OVERLAY STYLES (Modernized) --- */
                .slideshow-overlay {
                    position: absolute;
                    top: 0;
                    left: 0;
                    width: 100%;
                    height: 100%;
                    /* Adjusted Gradient for a smoother, richer shadow */
                    background: linear-gradient(to right, 
                        rgba(0, 0, 0, 0.75), /* Darker start */
                        rgba(0, 0, 0, 0.4) 40%, 
                        rgba(0, 0, 0, 0) 70% 
                    );
                    display: flex;
                    align-items: center;
                    padding: 0 8%;
                    box-sizing: border-box;
                    z-index: 10;
                }
                
                .overlay-text-content {
                    color: var(--color-white);
                    max-width: 600px;
                    text-shadow: 0 2px 8px rgba(0,0,0,0.8);
                }
                
                .project-title {
                    font-size: 3.2em; /* Big, bold title */
                    font-weight: 900;
                    font-family: 'Montserrat', sans-serif;
                    margin: 0 0 15px 0;
                    color: var(--color-white);
                    line-height: 1.1;
                }
                
                .project-tagline {
                    font-size: 1.7em;
                    font-weight: 600;
                    margin: 0 0 20px 0;
                    color: #d8ffec; /* Very light green for contrast */
                }
                
                .project-subtext {
                    font-size: 1.1em;
                    line-height: 1.6;
                    margin: 0 0 30px 0;
                }
                
                .get-started-button {
                    width: auto;
                    padding: 14px 35px;
                    font-size: 1.2em;
                    background-color: var(--color-accent); 
                    border: 3px solid var(--color-white); /* White border for pop */
                    box-shadow: 0 6px 12px rgba(0, 0, 0, 0.4);
                }
                
                .get-started-button:hover {
                    background-color: #256ba1;
                    box-shadow: 0 8px 15px rgba(0, 0, 0, 0.5);
                }


                /* --- ABOUT US STYLES --- */
                .about-us-container {
                    margin-bottom: 30px;
                }
                
                .about-us-container h2 {
                    color: var(--color-accent); /* Blue for the mission */
                    border-bottom: 2px solid var(--color-accent);
                    padding-bottom: 12px;
                }

                .about-us-container p {
                    line-height: 1.7;
                    font-size: 1.05em;
                }


                /* --- Form and Card Styling (Adjusted) --- */
                .card {
                    padding: 60px;
                    border-radius: 12px;
                }

                h2 {
                    color: var(--color-primary);
                    font-size: 1.6em;
                    font-weight: 700;
                    padding-bottom: 10px;
                    border-bottom: 1px solid var(--color-light-gray);
                }

                /* Form Input, Buttons, Grid remain functionally similar but inherit new theme variables */
                .form-and-map-grid {
                    display: grid;
                    grid-template-columns: 1fr;
                    gap: 30px;
                }

                @media (min-width: 1024px) {
                    .form-and-map-grid {
                        grid-template-columns: 1fr 2fr;
                    }
                }

                /* Minor adjustments for consistency */
                .map-note {
                    border-top: 1px solid var(--color-light-gray);
                }

                .prediction-result-card {
                    border: 2px solid var(--color-primary);
                }
                
                .treatment-box {
                    border-left: 5px solid var(--color-accent);
                }
                
                `}
            </style>

            <Header setPage={setPage} />

            <div className="app-container">
                {page === 'home' && (
                    <LandingPage
                        file={file}
                        handleFileChange={handleFileChange}
                        cropType={cropType}
                        setCropType={setCropType}
                        capturedLocation={capturedLocation}
                        handleLocationCapture={handleLocationCapture}
                        handleSubmit={handleSubmit}
                        loading={loading}
                        error={error}
                        prediction={prediction}
                        getTreatment={getTreatment}
                        getIdentifiedStatus={getIdentifiedStatus}
                        imagePreviewUrl={imagePreviewUrl}
                    />
                )}
                
                {page === 'dashboard' && (
                    <DashboardPage logData={loggedData} />
                )}
            </div>
        </>
    );
}

export default App;