const currentUser = JSON.parse(localStorage.getItem('currentUser'));

// 1. Fonction pour vérifier proprement les accès avant de charger le reste
function checkAuthAndInit() {
    if (!currentUser) {
        window.location.replace('login.html');
        return; // Stoppe l'exécution
    }

    // Accepte 'doctor' et 'medecin' pour éviter une boucle de redirection infinie
    if (currentUser.role !== 'doctor' && currentUser.role !== 'medecin') {
        window.location.replace('menu.html');
        return; // Stoppe l'exécution
    }

    // Sécurité supplémentaire au cas où 'full_name' serait vide
    document.getElementById('doctorName').textContent = currentUser.full_name || 'Médecin';
    
    // Lance le dashboard si tout est bon
    init();
}

let allAppointments = [];
let currentFilter = 'all';
let selectedAppointmentId = null;
let notifications = [];
let unreadCount = 0;
let cleanupNotificationListener = null;

function setupNotificationListener() {
    if (cleanupNotificationListener) {
        cleanupNotificationListener();
    }
    cleanupNotificationListener = window.electronAPI.onNewNotification((notification) => {
        if (notification.userId === currentUser.id) {
            notifications.unshift(notification);
            unreadCount++;
            updateNotificationUI();
            showToast('🔔 Nouvelle notification: ' + notification.title, 'info');
        }
    });
}

async function loadNotifications() {
    try {
        notifications = await window.electronAPI.getNotifications(currentUser.id);
        unreadCount = notifications.filter(n => !n.is_read).length;
        updateNotificationUI();
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

function updateNotificationUI() {
    const badge = document.getElementById('notifCount');
    const list = document.getElementById('notificationsList');

    if (unreadCount > 0) {
        badge.textContent = unreadCount;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }

    if (notifications.length === 0) {
        list.innerHTML = '<div style="padding:20px;text-align:center;color:#999;">Aucune notification</div>';
        return;
    }

    list.innerHTML = notifications.map(notif => `
        <div class="notification-item ${notif.is_read ? '' : 'unread'}" onclick="markAsRead(${notif.id})">
            <div class="notif-title">${notif.title}</div>
            <div class="notif-message">${notif.message}</div>
            <div class="notif-time">${formatTime(notif.created_at)}</div>
        </div>
    `).join('');
}

function toggleNotifications() {
    const dropdown = document.getElementById('notificationDropdown');
    dropdown.classList.toggle('show');
}

async function markAsRead(notificationId) {
    try {
        await window.electronAPI.markNotificationRead(notificationId);
        const notif = notifications.find(n => n.id === notificationId);
        if (notif && !notif.is_read) {
            notif.is_read = 1;
            unreadCount = Math.max(0, unreadCount - 1);
            updateNotificationUI();
        }
    } catch (error) {
        console.error('Error marking notification as read:', error);
    }
}

async function markAllRead(event) {
    event.stopPropagation();
    try {
        await window.electronAPI.markAllNotificationsRead(currentUser.id);
        notifications.forEach(n => n.is_read = 1);
        unreadCount = 0;
        updateNotificationUI();
    } catch (error) {
        console.error('Error marking all as read:', error);
    }
}

function formatTime(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diff = Math.floor((now - date) / 1000);
    
    if (diff < 60) return "À l'instant";
    if (diff < 3600) return `Il y a ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `Il y a ${Math.floor(diff / 3600)} h`;
    return date.toLocaleDateString('fr-FR');
}

document.addEventListener('click', (e) => {
    const bell = document.querySelector('.notification-bell');
    const dropdown = document.getElementById('notificationDropdown');
    if (bell && dropdown && !bell.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.remove('show');
    }
});

async function loadAppointments() {
    try {
        const doctor = await window.electronAPI.dbGet(
            'SELECT id FROM doctors WHERE email = ?',
            [currentUser.email]
        );
        
        if (!doctor) {
            document.getElementById('appointmentsTable').innerHTML = 
                '<tr><td colspan="8" class="no-data">Aucun médecin associé à ce compte</td></tr>';
            return;
        }
        
        allAppointments = await window.electronAPI.getDoctorAppointments(doctor.id);
        updateStats();
        renderAppointments();
    } catch (error) {
        console.error('Error loading appointments:', error);
        document.getElementById('appointmentsTable').innerHTML = 
            '<tr><td colspan="8" class="no-data">Erreur de chargement des données.</td></tr>';
    }
}

function updateStats() {
    const total = allAppointments.length;
    const pending = allAppointments.filter(a => a.status === 'pending').length;
    const accepted = allAppointments.filter(a => a.status === 'accepted').length;
    
    document.getElementById('totalCount').textContent = total;
    document.getElementById('pendingCount').textContent = pending;
    document.getElementById('acceptedCount').textContent = accepted;
}

function renderAppointments() {
    const tbody = document.getElementById('appointmentsTable');
    
    let filtered = allAppointments;
    if (currentFilter !== 'all') {
        filtered = allAppointments.filter(a => a.status === currentFilter);
    }
    
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" class="no-data">Aucun rendez-vous ${currentFilter !== 'all' ? 'dans cette catégorie' : ''}</td></tr>`;
        return;
    }
    
    tbody.innerHTML = filtered.map(apt => {
        const statusClass = `status-${apt.status}`;
        const statusText = {
            'pending': 'En attente',
            'accepted': 'Accepté'
        }[apt.status] || apt.status;
        
        const isPending = apt.status === 'pending';
        
        return `
            <tr data-id="${apt.id}">
                <td>#${apt.id}</td>
                <td><strong>${apt.patient_name || 'Inconnu'}</strong></td>
                <td>
                    <div style="font-size:13px;">${apt.patient_email || '-'}</div>
                    <div style="font-size:12px;color:#999;">${apt.patient_phone || '-'}</div>
                </td>
                <td>${formatDate(apt.appointment_date)}</td>
                <td>${apt.appointment_time}</td>
                <td>${apt.notes || '-'}</td>
                <td><span class="status-badge-admin ${statusClass}">${statusText}</span></td>
                <td>
                    <div class="action-buttons">
                        ${isPending ? `
                            <button class="btn-accept" onclick="acceptAppointment(${apt.id})">✅ Accepter</button>
                            <button class="btn-reject" onclick="openDeleteModal(${apt.id})">🗑️ Supprimer</button>
                        ` : `
                            <span style="color:#5cb85c;font-weight:600;">✅ Traité</span>
                        `}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

// 2. Correction : Prise en charge explicite de 'event'
function filterAppointments(status, event) {
    currentFilter = status;
    document.querySelectorAll('.filter-tab').forEach(tab => tab.classList.remove('active'));
    if (event && event.target) {
        event.target.classList.add('active');
    }
    renderAppointments();
}

async function acceptAppointment(appointmentId) {
    try {
        const result = await window.electronAPI.updateAppointmentStatus(appointmentId, 'accepted');
        
        if (result.success) {
            const apt = allAppointments.find(a => a.id === appointmentId);
            if (apt) apt.status = 'accepted';
            
            updateStats();
            renderAppointments();
            showToast('✅ Rendez-vous accepté avec succès ! Le patient a été notifié.', 'success');
        } else {
            showToast('❌ Erreur: ' + result.error, 'error');
        }
    } catch (error) {
        console.error('Error accepting appointment:', error);
        showToast('❌ Erreur lors de l\'acceptation', 'error');
    }
}

function openDeleteModal(appointmentId) {
    selectedAppointmentId = appointmentId;
    document.getElementById('deleteReason').value = '';
    document.getElementById('deleteModal').style.display = 'block';
}

function closeDeleteModal() {
    document.getElementById('deleteModal').style.display = 'none';
    selectedAppointmentId = null;
}

async function confirmDelete() {
    if (!selectedAppointmentId) return;
    
    const reason = document.getElementById('deleteReason').value.trim();
    
    try {
        const result = await window.electronAPI.deleteAppointment(selectedAppointmentId, reason);
        
        if (result.success) {
            allAppointments = allAppointments.filter(a => a.id !== selectedAppointmentId);
            
            updateStats();
            renderAppointments();
            closeDeleteModal();
            showToast('🗑️ Rendez-vous supprimé. Le patient a été notifié.', 'success');
        } else {
            showToast('❌ Erreur: ' + result.error, 'error');
        }
    } catch (error) {
        console.error('Error deleting appointment:', error);
        showToast('❌ Erreur lors de la suppression', 'error');
    }
}

window.onclick = function(event) {
    const modal = document.getElementById('deleteModal');
    if (event.target === modal) {
        closeDeleteModal();
    }
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('fr-FR', options);
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = `toast-notification toast-${type}`;
    void toast.offsetWidth;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}

function goBack() {
    window.location.href = 'menu.html';
}

function logout() {
    if (cleanupNotificationListener) {
        cleanupNotificationListener();
    }
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
}

async function init() {
    setupNotificationListener();
    await loadNotifications();
    await loadAppointments();
}

// 3. Appel de la vérification initiale
checkAuthAndInit();