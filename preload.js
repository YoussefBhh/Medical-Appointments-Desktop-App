const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    // Base de données
    dbQuery: (sql, params) => ipcRenderer.invoke('db-query', sql, params),
    dbRun:   (sql, params) => ipcRenderer.invoke('db-run',   sql, params),
    dbGet:   (sql, params) => ipcRenderer.invoke('db-get',   sql, params),
    dbAll:   (sql, params) => ipcRenderer.invoke('db-all',   sql, params),

    // Navigation
    navigateTo: (page) => ipcRenderer.send('navigate-to', page),

    // Grok AI
    grokChat: (conversationHistory) => ipcRenderer.invoke('grok-chat', conversationHistory),

    // Notifications
    createNotification: (userId, appointmentId, title, message, type) => 
        ipcRenderer.invoke('create-notification', userId, appointmentId, title, message, type),
    
    getNotifications: (userId) => ipcRenderer.invoke('get-notifications', userId),
    
    markNotificationRead: (notificationId) => ipcRenderer.invoke('mark-notification-read', notificationId),
    
    markAllNotificationsRead: (userId) => ipcRenderer.invoke('mark-all-notifications-read', userId),
    
    onNewNotification: (callback) => {
        const handler = (event, notification) => callback(notification);
        ipcRenderer.on('new-notification', handler);
        return () => ipcRenderer.removeListener('new-notification', handler);
    },

    // Admin Doctor
    updateAppointmentStatus: (appointmentId, newStatus, doctorNotes) => 
        ipcRenderer.invoke('update-appointment-status', appointmentId, newStatus, doctorNotes),
    
    deleteAppointment: (appointmentId, reason) => 
        ipcRenderer.invoke('delete-appointment', appointmentId, reason),
    
    getDoctorAppointments: (doctorId) => ipcRenderer.invoke('get-doctor-appointments', doctorId)
});