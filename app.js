/**
 * Dr. Alaa Clinic - Core Logic
 */

const STATE_KEY = 'dr_alaa_clinic_data';

// Initial Empty State
const initialState = {
    history: [], // Array of completed days
    currentDay: null, // Object or null
};

// Global State
let appState = JSON.parse(localStorage.getItem(STATE_KEY)) || initialState;

// DOM Elements
const views = {
    dashboard: document.getElementById('dashboard'),
    'active-day': document.getElementById('active-day'),
    reports: document.getElementById('reports')
};

const navItems = document.querySelectorAll('.nav-links li');

// --- Initialization ---

function initApp() {
    renderDashboard();
    renderQueue();
    checkActiveDay();

    // Set date on dashboard
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('dash-date').textContent = new Date().toLocaleDateString('ar-EG', options);
}

function saveState() {
    localStorage.setItem(STATE_KEY, JSON.stringify(appState));
    renderDashboard(); // Update stats whenever state changes
}

// --- Navigation ---

window.switchView = function (viewName) {
    // Hide all
    Object.values(views).forEach(el => el.style.display = 'none');
    navItems.forEach(el => el.classList.remove('active'));

    // Show one
    if (views[viewName]) views[viewName].style.display = 'block';

    // Highlight nav
    const index = ['dashboard', 'active-day', 'reports'].indexOf(viewName);
    if (navItems[index]) navItems[index].classList.add('active');

    // Refresh data if needed
    if (viewName === 'reports') renderReports();
    if (viewName === 'dashboard') renderDashboard();
}

function checkActiveDay() {
    const btnResume = document.getElementById('resume-btn');
    if (appState.currentDay) {
        btnResume.style.display = 'inline-block';
        document.getElementById('active-date-display').textContent = appState.currentDay.date;
        updateQueueUI();
    } else {
        btnResume.style.display = 'none';
    }
}

// --- Dashboard Logic ---

function renderDashboard() {
    // Calculate Totals
    let totalYear = 0;
    let totalMonth = 0;
    let totalToday = 0;

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();

    // Sum from History
    appState.history.forEach(day => {
        const dayDate = new Date(day.date); // "YYYY-MM-DD" works directly
        totalYear += day.totalRevenue;

        if (dayDate.getMonth() === currentMonth && dayDate.getFullYear() === currentYear) {
            totalMonth += day.totalRevenue;
        }
    });

    // Add Current Active Day if exists
    if (appState.currentDay) {
        totalYear += appState.currentDay.totalRevenue;
        totalMonth += appState.currentDay.totalRevenue;
        totalToday = appState.currentDay.totalRevenue;
    }

    // Update UI
    document.getElementById('dash-today-income').textContent = totalToday.toLocaleString() + ' ج.م';
    document.getElementById('dash-month-income').textContent = totalMonth.toLocaleString() + ' ج.م';
    document.getElementById('dash-year-income').textContent = totalYear.toLocaleString() + ' ج.م';
}

// --- Active Day Logic ---

window.startNewDay = function () {
    if (appState.currentDay) {
        alert('يوجد يوم عمل مفتوح بالفعل! يرجى إنهاؤه أولاً.');
        switchView('active-day');
        return;
    }
    document.getElementById('date-modal').classList.add('open');
    // Safer date setting
    const today = new Date();
    const dateString = today.toISOString().split('T')[0];
    document.getElementById('new-day-date').value = dateString;
}

window.closeModal = function () {
    document.getElementById('date-modal').classList.remove('open');
}

window.confirmNewDay = function () {
    const rawDate = document.getElementById('new-day-date').value;
    if (!rawDate) return;

    appState.currentDay = {
        date: rawDate,
        patients: [],
        totalRevenue: 0,
        examCount: 0,
        revisitCount: 0
    };

    saveState();
    closeModal();
    checkActiveDay();
    switchView('active-day');
}

window.endDay = function () {
    if (!confirm('هل أنت متأكد من إنهاء يوم العمل؟ سيتم حفظ البيانات في السجل.')) return;

    if (appState.currentDay) {
        appState.history.unshift(appState.currentDay); // Add to beginning of history
        appState.currentDay = null; // Clear active day
        saveState();
        checkActiveDay();
        renderDashboard();
        switchView('dashboard');
    }
}

// --- Patient & Queue Logic ---

// UI Selection helper
window.selectType = function (type) {
    document.querySelectorAll('.radio-card').forEach(el => el.classList.remove('selected'));
    document.querySelector(`input[value="${type}"]`).parentElement.classList.add('selected');
    // Ensure the radio is actually checked
    document.querySelector(`input[value="${type}"]`).checked = true;
}

window.addPatient = function (e) {
    e.preventDefault();
    if (!appState.currentDay) {
        alert('يرجى بدء يوم جديد أولاً!');
        return;
    }

    const nameInput = document.getElementById('p-name');
    const typeInput = document.querySelector('input[name="p-type"]:checked');

    const name = nameInput.value;
    const type = typeInput.value; // 'exam' or 'revisit'
    const price = type === 'exam' ? 250 : 50;

    const newPatient = {
        id: Date.now(),
        name: name,
        type: type,
        price: price,
        status: 'waiting', // New default status
        time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
    };

    appState.currentDay.patients.push(newPatient);
    appState.currentDay.totalRevenue += price;
    if (type === 'exam') appState.currentDay.examCount++;
    else appState.currentDay.revisitCount++;

    saveState();
    updateQueueUI();
    nameInput.value = ''; // Reset input
    nameInput.focus();
}

window.markDone = function (id) {
    if (!appState.currentDay) return;

    // Find patient and update status
    const patientIndex = appState.currentDay.patients.findIndex(p => p.id === id);
    if (patientIndex !== -1) {
        appState.currentDay.patients[patientIndex].status = 'completed';
        saveState();
        updateQueueUI();
    }
}

function updateQueueUI() {
    if (!appState.currentDay) return;

    // Update Headline Stats (Total registered today)
    document.getElementById('today-count').textContent = appState.currentDay.patients.length;
    document.getElementById('today-total').textContent = appState.currentDay.totalRevenue;

    // Render List - ONLY Waiting patients
    const list = document.getElementById('queue-list');
    list.innerHTML = '';

    // Filter for waiting and KEEP order (FIFO)
    const waitingList = appState.currentDay.patients.filter(p => !p.status || p.status === 'waiting');

    if (waitingList.length === 0) {
        list.innerHTML = '<div class="empty-state">لا توجد حالات في الانتظار</div>';
        return;
    }

    // Display in order of arrival (Oldest first)
    waitingList.forEach((p) => {
        const typeLabel = p.type === 'exam' ? 'كشف' : 'إعادة';
        const typeClass = p.type === 'exam' ? 'type-exam' : 'type-revisit';

        const item = document.createElement('div');
        item.className = 'queue-item';
        item.innerHTML = `
            <div class="p-info">
                <h4>${p.name}</h4>
                <div style="margin-top:4px;">
                    <span class="${typeClass}">${typeLabel}</span>
                    <small>${p.time}</small>
                </div>
            </div>
            <div class="queue-actions">
                <div class="p-price">${p.price} ج.م</div>
                <button class="btn-done" onclick="markDone(${p.id})">✔ دخل</button>
            </div>
        `;
        list.appendChild(item);
    });
}
// Alias for old call if any
const renderQueue = updateQueueUI;


// --- Reports Logic ---

function renderReports() {
    const tbody = document.getElementById('history-table-body');
    tbody.innerHTML = '';

    if (appState.history.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:2rem;">لا توجد سجلات سابقة</td></tr>';
        return;
    }

    appState.history.forEach(day => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${day.date}</td>
            <td>${day.examCount || 0}</td>
            <td>${day.revisitCount || 0}</td>
            <td style="font-weight:bold; color:var(--primary);">${day.totalRevenue} ج.م</td>
        `;
        tbody.appendChild(row);
    });
}

// Start App
window.addEventListener('DOMContentLoaded', initApp);
