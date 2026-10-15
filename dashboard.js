const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser) {
    window.location.href = 'login.html';
}

if (currentUser.role === 'doctor') {
    window.location.href = 'admin dashboard.html';
}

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
            showToast('🔔 ' + notification.title, 'info');
            playNotificationSound();
            loadDashboard();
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
        badge.textContent = unreadCount > 99 ? '99+' : unreadCount;
        badge.style.display = 'flex';
    } else {
        badge.style.display = 'none';
    }
    
    if (notifications.length === 0) {
        list.innerHTML = '<div style="padding:15px;text-align:center;color:#999;font-size:13px;">Aucune notification</div>';
        return;
    }
    
    list.innerHTML = notifications.map(notif => {
        const typeIcon = notif.type === 'accepted' ? '✅' : notif.type === 'rejected' ? '❌' : '📋';
        return `
            <div style="padding:12px 15px;border-bottom:1px solid #f0f0f0;cursor:pointer;${notif.is_read ? '' : 'background:#f0f4ff;border-left:3px solid #667eea;'}" 
                 onclick="markAsRead(${notif.id})">
                <div style="font-weight:600;font-size:13px;margin-bottom:4px;">${typeIcon} ${notif.title}</div>
                <div style="font-size:12px;color:#666;line-height:1.4;">${notif.message}</div>
                <div style="font-size:11px;color:#999;margin-top:4px;">${formatTime(notif.created_at)}</div>
            </div>
        `;
    }).join('');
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

function playNotificationSound() {
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    } catch (e) {}
}

document.addEventListener('click', (e) => {
    const bell = document.getElementById('notifBell');
    const dropdown = document.getElementById('notificationDropdown');
    if (bell && dropdown && !bell.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.remove('show');
    }
});

async function loadDashboard() {
    try {
        const total = await window.electronAPI.dbGet(
            'SELECT COUNT(*) as count FROM appointments WHERE user_id = ?',
            [currentUser.id]
        );
        
        const pending = await window.electronAPI.dbGet(
            `SELECT COUNT(*) as count FROM appointments 
             WHERE user_id = ? AND status = 'pending'`,
            [currentUser.id]
        );
        
        const accepted = await window.electronAPI.dbGet(
            `SELECT COUNT(*) as count FROM appointments 
             WHERE user_id = ? AND status = 'accepted'`,
            [currentUser.id]
        );
        
        const rejected = await window.electronAPI.dbGet(
            `SELECT COUNT(*) as count FROM appointments 
             WHERE user_id = ? AND status = 'rejected'`,
            [currentUser.id]
        );
        
        document.getElementById('totalAppointments').textContent = total.count;
        document.getElementById('pendingAppointments').textContent = pending.count;
        document.getElementById('acceptedAppointments').textContent = accepted.count;
        document.getElementById('rejectedAppointments').textContent = rejected.count;
        
        const appointments = await window.electronAPI.dbAll(
            `SELECT a.*, d.full_name as doctor_name, d.specialty 
             FROM appointments a 
             JOIN doctors d ON a.doctor_id = d.id 
             WHERE a.user_id = ? 
             ORDER BY a.appointment_date DESC, a.appointment_time DESC`,
            [currentUser.id]
        );
        
        const tbody = document.getElementById('appointmentsList');
        
        if (appointments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="no-data">Aucun rendez-vous trouvé</td></tr>';
            return;
        }
        
        tbody.innerHTML = appointments.map(apt => {
            const statusClass = `status-${apt.status}`;
            const statusText = {
                'pending': '⏳ En attente',
                'accepted': '✅ Accepté',
                'rejected': '❌ Refusé'
            }[apt.status] || apt.status;
            
            return `
                <tr>
                    <td>${formatDate(apt.appointment_date)}</td>
                    <td>${apt.appointment_time}</td>
                    <td>${apt.doctor_name}</td>
                    <td>${apt.specialty}</td>
                    <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                    <td>${apt.notes || '-'}</td>
                </tr>
            `;
        }).join('');
        
    } catch (error) {
        console.error('Erreur chargement dashboard:', error);
    }
}

function formatDate(dateString) {
    const options = { year: 'numeric', month: 'long', day: 'numeric' };
    return new Date(dateString).toLocaleDateString('fr-FR', options);
}

function goBack() {
    window.location.href = 'menu.html';
}

function showToast(message, type = 'info') {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.className = `toast-notification toast-${type}`;
    void toast.offsetWidth;
    toast.classList.add('show');
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4000);
}

async function init() {
    setupNotificationListener();
    await loadNotifications();
    await loadDashboard();
}

init();