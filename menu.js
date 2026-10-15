let currentUser = null;
let notifications = [];
let unreadCount = 0;
let cleanupNotificationListener = null;

document.addEventListener('DOMContentLoaded', () => {
    currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser) {
        window.location.href = 'login.html';
        return;
    }
    
    document.getElementById('userName').textContent = currentUser.full_name;
    
    if (currentUser.role === 'doctor') {
        window.location.href = 'admin dashboard.html';
        return;
    }
    
    setupNotificationListener();
    loadNotifications();
});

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
    const badge = document.getElementById('notifCountMenu');
    const list = document.getElementById('notificationsListMenu');
    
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
                 onclick="markAsReadMenu(${notif.id})">
                <div style="font-weight:600;font-size:13px;margin-bottom:4px;">${typeIcon} ${notif.title}</div>
                <div style="font-size:12px;color:#666;line-height:1.4;">${notif.message}</div>
                <div style="font-size:11px;color:#999;margin-top:4px;">${formatTime(notif.created_at)}</div>
            </div>
        `;
    }).join('');
}

function toggleNotifications() {
    const dropdown = document.getElementById('notificationDropdownMenu');
    dropdown.classList.toggle('show');
}

async function markAsReadMenu(notificationId) {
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

async function markAllReadMenu(event) {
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
    const dropdown = document.getElementById('notificationDropdownMenu');
    if (bell && dropdown && !bell.contains(e.target) && !dropdown.contains(e.target)) {
        dropdown.classList.remove('show');
    }
});

function navigateTo(page) {
    window.location.href = page;
}

function logout() {
    if (cleanupNotificationListener) {
        cleanupNotificationListener();
    }
    localStorage.removeItem('currentUser');
    window.location.href = 'login.html';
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