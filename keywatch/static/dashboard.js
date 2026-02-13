// Global variables
let currentMonth = new Date().getMonth();
let currentYear = new Date().getFullYear();
let allDomainsData = [];
let selectedDomain = '';

document.addEventListener('DOMContentLoaded', function() {
  const sidebar = document.getElementById("sidebar");
  const toggleBtn = document.getElementById("toggle-projects");
  const backBtn = document.getElementById("back-to-all");
  const rows = Array.from(document.querySelectorAll("tbody tr"));

  // Load data
  try {
    const chartDataEl = document.getElementById("chart-data");
    if (chartDataEl) {
      allDomainsData = JSON.parse(chartDataEl.textContent);
    }
  } catch (e) {
    console.error("Error loading data:", e);
  }

  // Sidebar toggle
  toggleBtn.addEventListener("click", () => {
    sidebar.style.display = sidebar.style.display === "block" ? "none" : "block";
  });

  // Close sidebar when clicking outside
  document.addEventListener("click", (e) => {
    if (!sidebar.contains(e.target) && !toggleBtn.contains(e.target)) {
      sidebar.style.display = "none";
    }
  });

  // Menu item clicks
  document.getElementById("graph-link")?.addEventListener("click", () => {
    openModal('graphs-modal');
    sidebar.style.display = "none";
    setTimeout(() => initializeCharts(), 100);
  });

  document.getElementById("reports-link")?.addEventListener("click", () => {
    openModal('reports-modal');
    sidebar.style.display = "none";
  });

  document.getElementById("bulk-link")?.addEventListener("click", () => {
    openModal('bulk-modal');
    sidebar.style.display = "none";
  });

  document.getElementById("calendar-link")?.addEventListener("click", () => {
    openModal('calendar-modal');
    sidebar.style.display = "none";
    renderCalendar();
  });

  document.getElementById("search-link")?.addEventListener("click", () => {
    openModal('search-modal');
    sidebar.style.display = "none";
  });

  document.getElementById("details-link")?.addEventListener("click", () => {
    openModal('details-modal');
    sidebar.style.display = "none";
  });

  // Project filtering
  document.querySelectorAll(".project-item").forEach(item => {
    item.addEventListener("click", () => {
      const selected = item.getAttribute("data-project");
      rows.forEach(row => {
        const proj = row.querySelector("td:first-child")?.textContent.trim();
        row.style.display = (proj === selected) ? "" : "none";
      });
      sidebar.style.display = "none";
      backBtn.style.display = "block";
    });
  });

  // Back to all domains
  backBtn.addEventListener("click", () => {
    rows.forEach(row => {
      row.style.display = "";
    });
    backBtn.style.display = "none";
  });

  // Stat card filtering
  document.querySelectorAll(".stat-card").forEach(card => {
    card.addEventListener("click", () => {
      const filter = card.getAttribute("data-filter");
      rows.forEach(row => {
        if (filter === "all") {
          row.style.display = "";
        } else {
          const daysLeftCell = row.querySelector("td:nth-child(5)");
          const daysLeftText = daysLeftCell?.textContent.trim();
          const daysLeft = parseInt(daysLeftText);
          
          if (filter === "warning" && !isNaN(daysLeft) && daysLeft <= 7 && daysLeft > 0) {
            row.style.display = "";
          } else if (filter === "critical" && !isNaN(daysLeft) && daysLeft <= 30) {
            row.style.display = "";
          } else if (filter !== "all") {
            row.style.display = "none";
          }
        }
      });
      backBtn.style.display = "block";
    });
  });

  // Bell notifications
  setupBellNotifications();
  
  // Popup notifications
  setupPopupNotifications();

  // File upload drag & drop
  setupFileUpload();
});

// Modal functions
function openModal(modalId) {
  document.getElementById(modalId).style.display = "flex";
}

function closeModal(modalId) {
  document.getElementById(modalId).style.display = "none";
}

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(modal => {
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      modal.style.display = 'none';
    }
  });
});

// Bell notifications
function setupBellNotifications() {
  const bellIcon = document.getElementById("ssl-alert-bell");
  const bellCount = document.getElementById("ssl-alert-count");
  const bellDropdown = document.getElementById("ssl-alert-dropdown");
  const bellList = document.getElementById("ssl-alert-list");
  
  try {
    const alertsJson = document.getElementById("bell-alerts-json").textContent;
    const alerts = JSON.parse(alertsJson);
    
    if (alerts && alerts.length > 0) {
      bellCount.textContent = alerts.length;
      bellCount.style.display = "inline-block";
      
      alerts.forEach(alert => {
        const li = document.createElement("li");
        li.style.cssText = "padding:8px 0;border-bottom:1px solid #2d3548;font-size:0.95rem;color:#e0e0e0;";
        li.innerHTML = `<strong>${alert.domain}</strong><br><span style="color:#f44336;">Expires in ${alert.days_left} days</span>`;
        bellList.appendChild(li);
      });
    }
  } catch (e) {
    console.error("Error loading bell alerts:", e);
  }

  bellIcon.addEventListener("click", (e) => {
    e.stopPropagation();
    bellDropdown.style.display = bellDropdown.style.display === "none" ? "block" : "none";
  });

  document.addEventListener("click", (e) => {
    if (!bellDropdown.contains(e.target) && !bellIcon.contains(e.target)) {
      bellDropdown.style.display = "none";
    }
  });
}

// Popup notifications
function setupPopupNotifications() {
  try {
    const expiringJson = document.getElementById("expiring-json").textContent;
    const expiring = JSON.parse(expiringJson);
    
    if (expiring && expiring.length > 0) {
      const popup = document.getElementById("popup-card");
      const list = document.getElementById("expiring-list");
      
      expiring.forEach(item => {
        const li = document.createElement("li");
        li.textContent = `${item.domain} - ${item.days_left} days left`;
        list.appendChild(li);
      });
      
      popup.style.display = "block";
    }
  } catch (e) {
    console.error("Error loading expiring notifications:", e);
  }
}

// Initialize Charts
function initializeCharts() {
  if (!allDomainsData || allDomainsData.length === 0) return;

  const data = allDomainsData;
  
  // Calculate stats
  const healthy = data.filter(d => d.days_left > 30).length;
  const warning = data.filter(d => d.days_left > 0 && d.days_left <= 30).length;
  const expired = data.filter(d => d.days_left <= 0).length;

  // Expiry ranges
  const range0_7 = data.filter(d => d.days_left > 0 && d.days_left <= 7).length;
  const range8_15 = data.filter(d => d.days_left >= 8 && d.days_left <= 15).length;
  const range16_30 = data.filter(d => d.days_left >= 16 && d.days_left <= 30).length;
  const range31_60 = data.filter(d => d.days_left >= 31 && d.days_left <= 60).length;
  const range60plus = data.filter(d => d.days_left > 60).length;

  // Project counts
  const projects = {};
  data.forEach(d => {
    const proj = d.project || 'Unknown';
    projects[proj] = (projects[proj] || 0) + 1;
  });

  // Registrar counts
  const registrars = {};
  data.forEach(d => {
    const reg = d.registrar || 'Unknown';
    registrars[reg] = (registrars[reg] || 0) + 1;
  });

  // Chart defaults
  Chart.defaults.color = '#e0e0e0';
  Chart.defaults.borderColor = '#2d3548';

  // Destroy existing charts if they exist
  ['statusChart', 'expiryChart', 'projectChart', 'registrarChart', 'timelineChart'].forEach(id => {
    const canvas = document.getElementById(id);
    if (canvas && Chart.getChart(canvas)) {
      Chart.getChart(canvas).destroy();
    }
  });

  // Chart 1: Status Pie
  new Chart(document.getElementById('statusChart'), {
    type: 'doughnut',
    data: {
      labels: ['Healthy', 'Expiring Soon', 'Expired'],
      datasets: [{
        data: [healthy, warning, expired],
        backgroundColor: ['#4caf50', '#ff9800', '#f44336'],
        borderWidth: 2,
        borderColor: '#1a1f2e'
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#e0e0e0', padding: 10, font: {size: 10} } }
      }
    }
  });

  // Chart 2: Expiry Bar
  new Chart(document.getElementById('expiryChart'), {
    type: 'bar',
    data: {
      labels: ['0-7d', '8-15d', '16-30d', '31-60d', '60+d'],
      datasets: [{
        data: [range0_7, range8_15, range16_30, range31_60, range60plus],
        backgroundColor: ['#f44336', '#ff5722', '#ff9800', '#ffc107', '#4caf50']
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true, ticks: { color: '#e0e0e0', stepSize: 1 }, grid: { color: '#2d3548' } },
        x: { ticks: { color: '#e0e0e0', font: {size: 10} }, grid: { display: false } }
      },
      plugins: { legend: { display: false } }
    }
  });

  // Chart 3: Projects Pie
  new Chart(document.getElementById('projectChart'), {
    type: 'pie',
    data: {
      labels: Object.keys(projects),
      datasets: [{
        data: Object.values(projects),
        backgroundColor: ['#4a90e2', '#e91e63', '#9c27b0', '#ff9800', '#4caf50', '#00bcd4'],
        borderWidth: 2,
        borderColor: '#1a1f2e'
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: { position: 'bottom', labels: { color: '#e0e0e0', padding: 8, font: {size: 10} } }
      }
    }
  });

  // Chart 4: Registrar Bar
  new Chart(document.getElementById('registrarChart'), {
    type: 'bar',
    data: {
      labels: Object.keys(registrars),
      datasets: [{
        data: Object.values(registrars),
        backgroundColor: '#4a90e2'
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      scales: {
        x: { beginAtZero: true, ticks: { color: '#e0e0e0', stepSize: 1 }, grid: { color: '#2d3548' } },
        y: { ticks: { color: '#e0e0e0', font: {size: 10} }, grid: { display: false } }
      },
      plugins: { legend: { display: false } }
    }
  });

  // Chart 5: Timeline
  const timelineLabels = [];
  const timelineValues = [];
  for (let i = 0; i < 91; i += 7) {
    const date = new Date();
    date.setDate(date.getDate() + i);
    timelineLabels.push(date.toLocaleDateString('en-US', {month: 'short', day: 'numeric'}));
    const count = data.filter(d => d.days_left >= i && d.days_left < i + 7).length;
    timelineValues.push(count);
  }

  new Chart(document.getElementById('timelineChart'), {
    type: 'line',
    data: {
      labels: timelineLabels,
      datasets: [{
        label: 'Expiring Certificates',
        data: timelineValues,
        borderColor: '#f44336',
        backgroundColor: 'rgba(244, 67, 54, 0.1)',
        borderWidth: 2,
        fill: true,
        tension: 0.4
      }]
    },
    options: {
      responsive: true,
      scales: {
        y: { beginAtZero: true, ticks: { color: '#e0e0e0', stepSize: 1 }, grid: { color: '#2d3548' } },
        x: { ticks: { color: '#e0e0e0', font: {size: 9} }, grid: { color: '#2d3548' } }
      },
      plugins: {
        legend: { labels: { color: '#e0e0e0', font: {size: 10} } }
      }
    }
  });
}

// Export functions
function exportToCSV() {
  const csv = ['Domain,Project,Issued On,Expires On,Days Left,Status,Registrar'];
  allDomainsData.forEach(d => {
    csv.push(`${d.domain},${d.project || ''},${d.issued_on || ''},${d.expiry_date || ''},${d.days_left || ''},${d.status || ''},${d.registrar || ''}`);
  });
  downloadFile(csv.join('\n'), 'ssl-certificates.csv', 'text/csv');
}

function exportToJSON() {
  downloadFile(JSON.stringify(allDomainsData, null, 2), 'ssl-certificates.json', 'application/json');
}

function generatePDFReport() {
  alert('PDF generation feature coming soon!\n\nYou can use browser Print function (Ctrl+P) as a temporary solution.');
}

function printReport() {
  window.print();
}

function downloadFile(content, filename, type) {
  const blob = new Blob([content], { type: type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// Bulk operations
function setupFileUpload() {
  const uploadArea = document.getElementById('csv-upload-area');
  if (!uploadArea) return;

  ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    uploadArea.addEventListener(eventName, preventDefaults, false);
  });

  function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  ['dragenter', 'dragover'].forEach(eventName => {
    uploadArea.addEventListener(eventName, () => {
      uploadArea.style.background = 'rgba(74, 144, 226, 0.1)';
    }, false);
  });

  ['dragleave', 'drop'].forEach(eventName => {
    uploadArea.addEventListener(eventName, () => {
      uploadArea.style.background = '';
    }, false);
  });

  uploadArea.addEventListener('drop', (e) => {
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  }, false);
}

function handleFileUpload(event) {
  const file = event.target.files[0];
  if (file) {
    handleFile(file);
  }
}

function handleFile(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const content = e.target.result;
    document.getElementById('bulk-domains').value = content;
    alert(`File loaded: ${file.name}\n${content.split('\n').length} lines found.`);
  };
  reader.readAsText(file);
}

function bulkAddDomains() {
  const domains = document.getElementById('bulk-domains').value.trim().split('\n');
  const project = document.getElementById('bulk-project').value;
  
  if (!project) {
    alert('Please select a project!');
    return;
  }
  
  if (domains.length === 0 || domains[0] === '') {
    alert('Please enter domains!');
    return;
  }
  
  const form = document.createElement('form');
  form.method = 'POST';
  form.action = '/bulk_add_domains';
  
  const domainsInput = document.createElement('input');
  domainsInput.type = 'hidden';
  domainsInput.name = 'domains';
  domainsInput.value = domains.join(',');
  form.appendChild(domainsInput);
  
  const projectInput = document.createElement('input');
  projectInput.type = 'hidden';
  projectInput.name = 'project';
  projectInput.value = project;
  form.appendChild(projectInput);
  
  document.body.appendChild(form);
  form.submit();
}

function refreshAllDomains() {
  if (confirm('Refresh all certificates? This may take a few minutes.')) {
    window.location.href = '/refresh_all';
  }
}

function deleteExpired() {
  if (confirm('Delete all expired certificates?')) {
    window.location.href = '/delete_expired';
  }
}

// Calendar functions
function renderCalendar() {
  const monthNames = ["January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"];
  
  document.getElementById('calendar-month-year').textContent = 
    `${monthNames[currentMonth]} ${currentYear}`;
  
  const firstDay = new Date(currentYear, currentMonth, 1);
  const lastDay = new Date(currentYear, currentMonth + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startingDayOfWeek = firstDay.getDay();
  
  const container = document.getElementById('calendar-container');
  container.innerHTML = '';
  
  // Day headers
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  dayNames.forEach(day => {
    const header = document.createElement('div');
    header.className = 'calendar-day-header';
    header.textContent = day;
    container.appendChild(header);
  });
  
  // Empty cells before first day
  for (let i = 0; i < startingDayOfWeek; i++) {
    const emptyCell = document.createElement('div');
    emptyCell.className = 'calendar-day empty';
    container.appendChild(emptyCell);
  }
  
  // Days of month
  for (let day = 1; day <= daysInMonth; day++) {
    const dayCell = document.createElement('div');
    dayCell.className = 'calendar-day';
    
    const dayNumber = document.createElement('div');
    dayNumber.className = 'day-number';
    dayNumber.textContent = day;
    dayCell.appendChild(dayNumber);
    
    // Check for expiring certificates on this day
    const currentDate = new Date(currentYear, currentMonth, day);
    const expiring = allDomainsData.filter(d => {
      if (!d.expiry_date) return false;
      
      try {
        // Parse different date formats
        let expiryDate;
        
        // Try ISO format first (YYYY-MM-DD)
        if (d.expiry_date.includes('-') && d.expiry_date.length <= 10) {
          expiryDate = new Date(d.expiry_date);
        } 
        // Try full date format (Monday, October 20, 2025 at 10:00:00 AM)
        else if (d.expiry_date.includes(',')) {
          // Extract just the date part
          const datePart = d.expiry_date.split(' at ')[0];
          expiryDate = new Date(datePart);
        }
        // Try other formats
        else {
          expiryDate = new Date(d.expiry_date);
        }
        
        // Compare dates (only day, month, year - ignore time)
        return expiryDate.getDate() === currentDate.getDate() &&
               expiryDate.getMonth() === currentDate.getMonth() &&
               expiryDate.getFullYear() === currentDate.getFullYear();
      } catch (e) {
        console.error(`Error parsing date for ${d.domain}:`, d.expiry_date, e);
        return false;
      }
    });
    
    if (expiring.length > 0) {
      const badge = document.createElement('div');
      badge.className = 'calendar-badge';
      badge.textContent = expiring.length;
      
      // Color based on urgency (use the first domain's days_left)
      const daysLeft = expiring[0].days_left;
      if (daysLeft !== null && daysLeft !== undefined) {
        if (daysLeft <= 7) {
          badge.style.background = '#f44336';
        } else if (daysLeft <= 30) {
          badge.style.background = '#ff9800';
        } else {
          badge.style.background = '#4caf50';
        }
      } else {
        badge.style.background = '#909090';
      }
      
      dayCell.appendChild(badge);
      
      // Create tooltip text
      const tooltipText = expiring.map(d => {
        const days = d.days_left !== null ? `${d.days_left} days` : 'N/A';
        return `${d.domain} (${days})`;
      }).join('\n');
      
      dayCell.title = tooltipText;
      dayCell.style.cursor = 'pointer';
      
      dayCell.addEventListener('click', () => {
        const alertText = `📅 Expiring on ${currentDate.toDateString()}:\n\n` + 
              expiring.map(d => {
                const days = d.days_left !== null ? `${d.days_left} days left` : 'Unknown days';
                return `• ${d.domain}\n  ${days}`;
              }).join('\n\n');
        alert(alertText);
      });
    }
    
    // Highlight today
    const today = new Date();
    if (day === today.getDate() && currentMonth === today.getMonth() && currentYear === today.getFullYear()) {
      dayCell.classList.add('today');
    }
    
    container.appendChild(dayCell);
  }
  
  // Log for debugging
  console.log(`Calendar rendered for ${monthNames[currentMonth]} ${currentYear}`);
  console.log(`Total domains with expiry dates: ${allDomainsData.filter(d => d.expiry_date).length}`);
}

function changeMonth(direction) {
  currentMonth += direction;
  if (currentMonth > 11) {
    currentMonth = 0;
    currentYear++;
  } else if (currentMonth < 0) {
    currentMonth = 11;
    currentYear--;
  }
  renderCalendar();
}

// Search functions
function performSearch() {
  const searchTerm = document.getElementById('search-input').value.toLowerCase();
  const resultsDiv = document.getElementById('search-results');
  
  if (searchTerm.length < 2) {
    resultsDiv.innerHTML = '<p style="color:#909090; text-align:center; padding:20px;">Type at least 2 characters...</p>';
    return;
  }
  
  const results = allDomainsData.filter(d => 
    d.domain.toLowerCase().includes(searchTerm) ||
    (d.project && d.project.toLowerCase().includes(searchTerm)) ||
    (d.registrar && d.registrar.toLowerCase().includes(searchTerm))
  );
  
  if (results.length === 0) {
    resultsDiv.innerHTML = '<p style="color:#909090; text-align:center; padding:20px;">No results found</p>';
    return;
  }
  
  resultsDiv.innerHTML = results.map(d => `
    <div class="search-result-item">
      <div style="font-weight:600; color:#4a90e2;">${d.domain}</div>
      <div style="font-size:0.85rem; color:#b0b0b0;">
        Project: ${d.project || 'N/A'} | Days left: ${d.days_left || 'N/A'} | Registrar: ${d.registrar || 'N/A'}
      </div>
    </div>
  `).join('');
}

function filterByStatus(status) {
  const rows = document.querySelectorAll("tbody tr");
  
  rows.forEach(row => {
    const days = parseInt(row.getAttribute('data-days'));
    
    if (status === 'all') {
      row.style.display = '';
    } else if (status === 'healthy' && days > 30) {
      row.style.display = '';
    } else if (status === 'warning' && days > 0 && days <= 30) {
      row.style.display = '';
    } else if (status === 'critical' && days <= 7) {
      row.style.display = '';
    } else {
      row.style.display = 'none';
    }
  });
  
  closeModal('search-modal');
}

// Certificate details functions
function showCertificateDetails() {
  const domain = document.getElementById('domain-select').value;
  const detailsContent = document.getElementById('cert-details-content');
  
  if (!domain) {
    detailsContent.style.display = 'none';
    return;
  }
  
  const cert = allDomainsData.find(d => d.domain === domain);
  if (!cert) return;
  
  selectedDomain = domain;
  
  document.getElementById('detail-domain').textContent = cert.domain;
  document.getElementById('detail-project').textContent = cert.project || 'N/A';
  document.getElementById('detail-registrar').textContent = cert.registrar || 'N/A';
  document.getElementById('detail-issued').textContent = cert.issued_on || 'N/A';
  document.getElementById('detail-expires').textContent = cert.expiry_date || 'N/A';
  document.getElementById('detail-days').textContent = cert.days_left ? `${cert.days_left} days` : 'N/A';
  
  const statusEl = document.getElementById('detail-status');
  if (cert.days_left > 30) {
    statusEl.textContent = '✅ Healthy';
    statusEl.style.color = '#4caf50';
  } else if (cert.days_left > 0) {
    statusEl.textContent = '⚠️ Expiring Soon';
    statusEl.style.color = '#ff9800';
  } else {
    statusEl.textContent = '🔴 Expired';
    statusEl.style.color = '#f44336';
  }
  
  detailsContent.style.display = 'block';
}

function copyToClipboard(elementId) {
  const text = document.getElementById(elementId).textContent;
  navigator.clipboard.writeText(text).then(() => {
    alert(`Copied: ${text}`);
  });
}

function openDomainInNewTab() {
  if (selectedDomain) {
    window.open(`https://${selectedDomain}`, '_blank');
  }
}

function refreshSingleDomain() {
  if (selectedDomain && confirm(`Refresh certificate for ${selectedDomain}?`)) {
    window.location.href = `/refresh_domain?domain=${selectedDomain}`;
  }
}