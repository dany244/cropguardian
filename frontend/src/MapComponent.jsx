// frontend/src/MapComponent.jsx

import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

// Fix for default Leaflet marker icons not displaying correctly with React
delete L.Icon.Default.prototype._get  
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

// Default center (e.g., Central Africa, since this is a global issue)
const DEFAULT_CENTER = [0.0, 20.0]; 

function MapComponent({ logData }) {
  // If no data, use a default map center and zoom out
  const mapCenter = logData.length > 0 ? [logData[0].latitude, logData[0].longitude] : DEFAULT_CENTER;
  const zoomLevel = logData.length > 0 ? 5 : 2; 

  return (
    <div style={{ height: '500px', width: '100%' }}>
      <MapContainer 
        center={mapCenter} 
        zoom={zoomLevel} 
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="http://osm.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {/* Render markers for each logged disease point */}
        {logData.map((data, index) => (
          <Marker 
            key={index} 
            position={[data.latitude, data.longitude]}
          >
            <Popup>
              **Disease:** {data.disease}
              <br/>
              **Crop:** {data.cropType}
              <br/>
              **Reported:** {new Date(data.timestamp).toLocaleDateString()}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}

export default MapComponent;