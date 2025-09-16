// app.js - main dashboard logic, map integration, registration, SOS, dynamic population

let appData = {
  tourists: [],
  alerts: [],
  geoFences: [],
  iotDevices: []
};

let currentUser = null;
let touristMap = null;
let policeMap = null;
let touristMarkers = [];
let policeMarkers = [];
let mapTileURL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';

document.addEventListener('DOMContentLoaded', async () => {
  // Auth check
  currentUser = JSON.parse(localStorage.getItem('currentUser'));
  if (!currentUser) {
    window.location.href = 'index.html';
    return;
  }

  // UI: show role
  const roleDisplay = document.getElementById('currentRole');
  if (roleDisplay) roleDisplay.textContent = currentUser.role.charAt(0).toUpperCase() + currentUser.role.slice(1);

  setupNavigation();
  setupEventListeners();

  // Load static JSON data (tourists.json)
  try {
    const res = await fetch('tourists.json');
    appData.tourists = await res.json();
  } catch (err) {
    console.warn('No tourists.json found or fetch failed. Using default sample.');
    appData.tourists = [
      { id: 'T001', name: 'Rahul Mehta', coords: [28.6139,77.2090], city: 'New Delhi', safetyScore: 92, phone: '+91-9...'},
      { id: 'T002', name: 'Sophia Carter', coords: [26.1584,91.7615], city: 'Guwahati', safetyScore: 87, phone: '+44-7...'},
      { id: 'T003', name: 'Priya Sharma', coords: [19.0760,72.8777], city: 'Mumbai', safetyScore: 70, phone: '+91-9...'}
    ];
  }

  // sample alerts & devices
  appData.alerts = [
    { id: 'A001', type: 'Emergency', tourist: 'Priya Sharma', location: 'Guwahati', time: '12:25 PM', status: 'Active', description: 'SOS activated', priority: 'Critical' }
  ];
  appData.iotDevices = [
    { id: 'IOT001', tourist: 'T001', type: 'Smart Band', battery: 78, status: 'Connected' },
    { id: 'IOT002', tourist: 'T003', type: 'Panic Button', battery: 12, status: 'Emergency' }
  ];

  // Show the correct dashboard and initialize maps
  setupRoleView();

  // Populate data elements
  populateEmergencyContacts();
  populateAlerts();
  populateAnomalyDetection();
  populateIoTDevices();
  populateGeofences();
});

// --- navigation & role switching ---
const navigationConfig = {
  tourist: [
    { id: 'dashboard', label: 'Safety Dashboard', icon: '🛡️' },
    { id: 'registration', label: 'Digital ID', icon: '🆔' },
    { id: 'trip-planning', label: 'Trip Planner', icon: '🗺️' }
  ],
  police: [
    { id: 'dashboard', label: 'Command Center', icon: '🏢' },
    { id: 'alerts', label: 'Active Alerts', icon: '🚨' },
    { id: 'tourists', label: 'Tourist Monitor', icon: '👥' },
    { id: 'incidents', label: 'Incident Reports', icon: '📋' }
  ],
  admin: [
    { id: 'dashboard', label: 'System Overview', icon: '📊' },
    { id: 'analytics', label: 'Analytics', icon: '📈' },
    { id: 'config', label: 'Configuration', icon: '⚙️' },
    { id: 'reports', label: 'Reports', icon: '📑' }
  ]
};

function setupNavigation(){
  const navItems = document.getElementById('navItems');
  if (!navItems || !currentUser) return;
  navItems.innerHTML = '';
  const items = navigationConfig[currentUser.role] || navigationConfig['tourist'];
  items.forEach((it, idx) => {
    const div = document.createElement('div');
    div.className = 'nav-item' + (idx === 0 ? ' active': '');
    div.setAttribute('data-section', it.id);
    div.innerHTML = `${it.icon} ${it.label}`;
    div.addEventListener('click', () => switchSection(it.id));
    navItems.appendChild(div);
  });
}

function switchRole(){
  const modal = document.getElementById('roleModal');
  if(modal) modal.classList.remove('hidden');
  // role modal listeners
  document.querySelectorAll('.role-card').forEach(card => {
    card.onclick = () => {
      const role = card.getAttribute('data-role');
      // quick local switch for demo (doesn't change auth)
      currentUser.role = role;
      localStorage.setItem('currentUser', JSON.stringify(currentUser));
      setupNavigation();
      setupRoleView();
      document.getElementById('roleModal').classList.add('hidden');
    };
  });
}

function logout(){
  localStorage.removeItem('currentUser');
  window.location.href = 'index.html';
}

function switchSection(sectionId){
  // hide all dashboards & sections
  document.querySelectorAll('.dashboard, .section').forEach(el => el.classList.add('hidden'));
  // If dashboard section
  if(sectionId === 'dashboard'){
    document.getElementById(`${currentUser.role}-dashboard`)?.classList.remove('hidden');
  } else {
    const sec = document.getElementById(sectionId);
    if(sec) sec.classList.remove('hidden');
  }
  // update nav active
  document.querySelectorAll('.nav-item').forEach(n=> n.classList.remove('active'));
  const active = document.querySelector(`.nav-item[data-section="${sectionId}"]`);
  if(active) active.classList.add('active');
}

// --- role specific view & maps ---
function setupRoleView(){
  // hide all
  document.querySelectorAll('.dashboard, .section').forEach(el => el.classList.add('hidden'));
  // Show selected role dashboard default (dashboard)
  document.getElementById(`${currentUser.role}-dashboard`)?.classList.remove('hidden');

  // init maps depending on role
  if(currentUser.role === 'tourist'){
    initTouristMap();
  } else if(currentUser.role === 'police'){
    initPoliceMap();
  } else if(currentUser.role === 'admin'){
    initAdminOverview();
  }
}

// --- maps ---
function initTouristMap(){
  const el = document.getElementById('touristMap');
  if(!el) return;
  if(touristMap) touristMap.remove(); // cleanup
  touristMap = L.map('touristMap', { minZoom:3 }).setView([20.5937, 78.9629], 5);
  L.tileLayer(mapTileURL, { attribution: '&copy; OpenStreetMap contributors' }).addTo(touristMap);

  // place markers
  touristMarkers.forEach(m => m.remove());
  touristMarkers = [];

  appData.tourists.forEach(t => {
    const color = t.safetyScore > 80 ? '#16a34a' : t.safetyScore > 60 ? '#f59e0b' : '#dc2626';
    const marker = L.circleMarker(t.coords, {
      radius: 8,
      fillColor: color,
      color: '#111',
      weight: 1,
      fillOpacity: 0.9
    }).addTo(touristMap).bindPopup(`<b>${t.name}</b><br>${t.city}<br>Safety Score: ${t.safetyScore}`);
    touristMarkers.push(marker);
  });

  // show current user location text if user is a tourist and present in data
  const locText = document.getElementById('touristLocationText');
  if(currentUser.role === 'tourist') {
    const t = appData.tourists.find(x => x.email === currentUser.email || x.name.toLowerCase().includes(currentUser.name?.split(' ')[0]?.toLowerCase()));
    if(t) locText.innerText = `${t.city} — Lat: ${t.coords[0]}, Lng: ${t.coords[1]}`;
    else locText.innerText = `Map shows live tourist locations.`;
  }
}

function initPoliceMap(){
  const el = document.getElementById('policeMap');
  if(!el) return;
  if(policeMap) policeMap.remove();
  policeMap = L.map('policeMap', { minZoom:3 }).setView([20.5937,78.9629],5);
  L.tileLayer(mapTileURL, { attribution: '&copy; OpenStreetMap contributors' }).addTo(policeMap);

  policeMarkers.forEach(m => m.remove());
  policeMarkers = [];

  appData.tourists.forEach(t => {
    const color = t.safetyScore > 80 ? '#16a34a' : t.safetyScore > 60 ? '#f59e0b' : '#dc2626';
    const marker = L.circleMarker(t.coords, {
      radius: 8,
      fillColor: color,
      color: '#111',
      weight: 1,
      fillOpacity: 0.9
    }).addTo(policeMap).bindPopup(`<b>${t.name}</b><br>${t.city}<br>Safety Score: ${t.safetyScore}`);
    policeMarkers.push(marker);
  });
}

// --- populate lists & cards ---
function populateEmergencyContacts(){
  const container = document.getElementById('emergencyContactsList');
  if(!container) return;
  container.innerHTML = '';
  // use emergency services (static for demo)
  const services = [
    { name: 'Police Control Room', contact: '100' },
    { name: 'Medical Emergency', contact: '102' },
    { name: 'Tourist Helpline', contact: '1363' }
  ];
  services.forEach(s => {
    const div = document.createElement('div');
    div.className = 'contact-item';
    div.innerHTML = `<div class="contact-info"><div class="contact-name">${s.name}</div><div class="contact-number">${s.contact}</div></div><button class="call-button" onclick="callEmergency('${s.contact}', '${s.name}')">Call</button>`;
    container.appendChild(div);
  });
}

function populateAlerts(){
  const container = document.getElementById('activeAlerts');
  const countEl = document.getElementById('alertCount');
  if(!container) return;
  container.innerHTML = '';
  appData.alerts.forEach(alert => {
    const d = document.createElement('div');
    const priority = alert.priority?.toLowerCase() || 'medium';
    d.className = `alert-item ${priority}`;
    d.innerHTML = `<div class="alert-header"><span class="alert-type">${alert.type}</span><span class="alert-time">${alert.time}</span></div><p class="alert-description">${alert.description}</p><div style="margin-top:8px;font-size:12px;color:#6b7280;"><strong>Tourist:</strong> ${alert.tourist} | <strong>Location:</strong> ${alert.location}</div>`;
    container.appendChild(d);
  });
  if(countEl) countEl.textContent = appData.alerts.filter(a=> a.status !== 'Resolved').length;
}

function populateAnomalyDetection(){
  const container = document.getElementById('anomalyGrid');
  if(!container) return;
  container.innerHTML = '';
  const anomalies = [
    { label:'Behavior Score', value:87, status:'safe'},
    { label:'Location Risk', value:65, status:'alert'},
    { label:'Movement Pattern', value:92, status:'safe'},
    { label:'Communication Gap', value:25, status:'critical'},
    { label:'Group Separation', value:78, status:'safe'},
    { label:'Time Deviation', value:45, status:'alert'}
  ];
  anomalies.forEach(a => {
    const item = document.createElement('div');
    item.className = `anomaly-item ${a.status}`;
    item.innerHTML = `<div class="anomaly-score">${a.value}</div><div class="anomaly-label">${a.label}</div>`;
    container.appendChild(item);
  });
}

function populateIoTDevices(){
  const container = document.getElementById('iotDevices');
  if(!container) return;
  container.innerHTML = '';
  appData.iotDevices.forEach(d => {
    const div = document.createElement('div');
    div.className = 'iot-device';
    const batteryClass = d.battery > 70 ? 'high' : d.battery > 30 ? 'medium' : 'low';
    div.innerHTML = `<div class="device-info"><h4>${d.type} - ${d.tourist}</h4><p>Last sync: ${d.lastSync || 'recent'} | Status: ${d.status}</p></div><div class="device-status"><span class="battery-level ${batteryClass}">${d.battery || 'N/A'}%</span></div>`;
    container.appendChild(div);
  });
}

function populateGeofences(){
  const container = document.getElementById('geofenceList');
  if(!container) return;
  container.innerHTML = '';
  const fences = [
    { id:'GF001', name:'Kaziranga Core Zone', type:'Restricted', alertLevel:'High' },
    { id:'GF002', name:'Border Security Zone', type:'High-Risk', alertLevel:'Critical' },
    { id:'GF003', name:'Tourist Safe Zone', type:'Safe', alertLevel:'Low' }
  ];
  fences.forEach(f => {
    const div = document.createElement('div');
    div.className = 'geofence-item';
    const statusClass = f.type.toLowerCase().replace(/[^a-z]/g, '-');
    div.innerHTML = `<div class="geofence-info"><h4>${f.name}</h4><p>Type: ${f.type} | Alert Level: ${f.alertLevel}</p></div><span class="geofence-status ${statusClass}">${f.type}</span>`;
    container.appendChild(div);
  });
}

// --- registration handling (save tourist to local storage & to appData) ---
function setupEventListeners(){
  // registration form
  const reg = document.getElementById('touristRegistration');
  if(reg) reg.addEventListener('submit', handleRegistration);

  // language selector (demo)
  const lang = document.getElementById('languageSelect');
  if(lang) lang.addEventListener('change', (e) => {
    showNotification(`Language changed to ${lang.options[lang.selectedIndex].text}`, 'info');
  });

  // download ID button (delegation)
  document.addEventListener('click', (e) => {
    if(e.target && e.target.id === 'downloadIdBtn') {
      downloadDigitalID();
    }
  });

  // SOS: handled inline in global window.triggerSOS below
}

function handleRegistration(e){
  e.preventDefault();
  const data = {
    id: 'T-'+Math.floor(Math.random()*9000 + 1000),
    name: document.getElementById('fullName').value || 'Unknown',
    nationality: document.getElementById('nationality').value || '',
    documentType: document.getElementById('documentType').value || '',
    documentNumber: document.getElementById('documentNumber').value || '',
    phone: document.getElementById('phoneNumber').value || '',
    email: document.getElementById('emailAddress').value || '',
    coords: [20.5937,78.9629],
    city: 'Unknown',
    safetyScore: 85
  };
  // push to appData and persist to localStorage for demo
  appData.tourists.push(data);
  localStorage.setItem('appData_tourists', JSON.stringify(appData.tourists));
  showNotification('✅ Registration successful. Digital ID generated and blockchain verification initiated.', 'success');
  // update maps & lists
  initTouristMap();
  initPoliceMap();
  populateEmergencyContacts();
}

// --- Download digital ID (demo) ---
function downloadDigitalID(){
  const idText = `Digital Tourist ID\n\nName: ${currentUser.name || 'Guest'}\nID: ${'T-'+Math.floor(Math.random()*100000)}\nVerified: Demo\n`;
  const link = document.createElement('a');
  link.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent(idText);
  link.download = 'Digital_Tourist_ID.txt';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  showNotification('✅ Digital ID downloaded', 'success');
}

// --- SOS handling (global) ---
window.triggerSOS = function(){
  const proceed = confirm('🚨 EMERGENCY SOS ALERT\n\nThis will notify emergency services and share your location. Proceed?');
  if(!proceed) return;
  showNotification('🚨 SOS ACTIVATED! Contacting emergency services...', 'error');
  // create new alert
  const newAlert = {
    id: 'A'+Math.floor(Math.random()*9000 +100),
    type: 'Emergency SOS',
    tourist: currentUser.name || 'Current User',
    location: 'Lat: 26.1584, Lng: 91.7615',
    time: new Date().toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}),
    status: 'Response Dispatched',
    description: 'Manual SOS activation - Emergency services dispatched',
    priority: 'Critical'
  };
  appData.alerts.unshift(newAlert);
  populateAlerts();
  // animate SOS button briefly
  const sos = document.querySelector('.sos-button');
  if(sos){ sos.textContent = '📡 SENDING...'; sos.disabled=true; setTimeout(()=>{ sos.textContent='🚨 SOS'; sos.disabled=false; }, 6000); }
}

// --- call emergency (demo) ---
window.callEmergency = function(number, name){
  showNotification(`📞 Calling ${name} (${number})...`, 'info');
  setTimeout(()=> {
    const ok = confirm(`📞 Connect call to ${name} (${number})? This is a demo.`);
    if(ok) showNotification('✅ Call connected (demo).', 'success');
    else showNotification('Call cancelled', 'info');
  }, 1200);
}

// --- small notification helper ---
function showNotification(message, type='info'){
  const n = document.createElement('div');
  n.style.cssText = 'position:fixed;top:100px;right:20px;max-width:360px;padding:14px 18px;border-radius:8px;color:#fff;z-index:3000;box-shadow:0 8px 24px rgba(0,0,0,0.16)';
  const colors = { success:'#138808', error:'#DC2626', warning:'#FF9A33', info:'#0B3D91' };
  n.style.background = colors[type] || colors.info;
  n.textContent = message;
  document.body.appendChild(n);
  setTimeout(()=> n.style.opacity='0.0', 4200);
  setTimeout(()=> { if(n.parentNode) n.parentNode.removeChild(n); }, 4700);
}

// --- admin quick overview init ---
function initAdminOverview(){
  document.getElementById('totalTourists').textContent = appData.tourists.length;
  document.getElementById('totalAlerts').textContent = appData.alerts.length;
  document.getElementById('activeTracking').textContent = appData.tourists.length;
  populateAnomalyDetection();
  populateIoTDevices();
}

// --- simple periodic updates (simulate live) ---
setInterval(()=> {
  // randomize one tourist's score slightly
  if(appData.tourists.length){
    const idx = Math.floor(Math.random()*appData.tourists.length);
    const t = appData.tourists[idx];
    const change = Math.floor(Math.random()*5)-2;
    t.safetyScore = Math.max(10, Math.min(100, (t.safetyScore||75) + change));
    // update maps if visible
    if(touristMap) initTouristMap();
    if(policeMap) initPoliceMap();
  }
}, 30000);
document.addEventListener("DOMContentLoaded", () => {
  const roleModal = document.getElementById("roleModal");
  const roleCards = document.querySelectorAll(".role-card");
  const currentRole = document.getElementById("currentRole");

  roleCards.forEach(card => {
    const button = card.querySelector("button");
    button.addEventListener("click", () => {
      const role = card.getAttribute("data-role");

      // ✅ Hide the modal
      roleModal.classList.add("hidden");

      // ✅ Update role in header
      if (currentRole) {
        currentRole.textContent = role.charAt(0).toUpperCase() + role.slice(1);
      }

      // ✅ Show correct dashboard
      showDashboard(role);
    });
  });
});

function showDashboard(role) {
  document.querySelectorAll(".dashboard").forEach(d => d.classList.add("hidden"));

  if (role === "tourist") {
    document.getElementById("tourist-dashboard").classList.remove("hidden");
  } else if (role === "police") {
    document.getElementById("police-dashboard").classList.remove("hidden");
  } else if (role === "admin") {
    document.getElementById("admin-dashboard").classList.remove("hidden");
  }
}

// Allow switching role manually
function switchRole() {
  document.getElementById("roleModal").classList.remove("hidden");
}
// === Live User Location Tracking on Leaflet ===
document.addEventListener("DOMContentLoaded", () => {
  // Create the map
  const touristMap = L.map("touristMap").setView([0, 0], 15);

  // Google-like map tiles (Carto)
  L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> contributors &copy; <a href="https://carto.com/">CARTO</a>',
    subdomains: "abcd",
    maxZoom: 20,
  }).addTo(touristMap);

  // Blue dot marker for user
  let userMarker = null;
  let userCircle = null;

  // Success callback
  function onLocationFound(e) {
    const lat = e.coords.latitude;
    const lng = e.coords.longitude;
    const accuracy = e.coords.accuracy;

    // If marker doesn't exist, create it
    if (!userMarker) {
      userMarker = L.marker([lat, lng], {
        icon: L.icon({
          iconUrl: "https://cdn-icons-png.flaticon.com/512/64/64113.png", // blue dot icon
          iconSize: [20, 20],
          iconAnchor: [10, 10],
        }),
      }).addTo(touristMap);

      userCircle = L.circle([lat, lng], {
        radius: accuracy,
        color: "#136AEC",
        fillColor: "#136AEC",
        fillOpacity: 0.15,
      }).addTo(touristMap);

      touristMap.setView([lat, lng], 16);
    } else {
      // Update position
      userMarker.setLatLng([lat, lng]);
      userCircle.setLatLng([lat, lng]).setRadius(accuracy);
      touristMap.panTo([lat, lng]);
    }
  }

  // Error callback
  function onLocationError(e) {
    alert("Could not get your location: " + e.message);
  }

  // Start watching position
  if ("geolocation" in navigator) {
    navigator.geolocation.watchPosition(onLocationFound, onLocationError, {
      enableHighAccuracy: true,
      maximumAge: 1000,
    });
  } else {
    alert("Geolocation is not supported by your browser.");
  }
});