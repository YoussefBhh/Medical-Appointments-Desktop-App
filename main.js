const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const Database = require('./db');

const db = new Database();

const GROQ_API_KEY = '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';

const SYSTEM_PROMPT = `Tu es un assistant médical virtuel intégré dans une application de prise de rendez-vous médicaux en Tunisie.

Ton rôle :
- Répondre aux questions générales sur la santé, les symptômes et les spécialités médicales
- Orienter les patients vers la bonne spécialité médicale selon leurs symptômes
- Rappeler que tu n'es pas un médecin et que pour tout diagnostic, il faut consulter un professionnel
- Pour prendre un rendez-vous, diriger vers la section "Liste des Médecins" de l'application

Spécialités disponibles : Cardiologie, Dermatologie, Pédiatrie, Neurologie, Ophtalmologie.
Réponds toujours en français, de façon concise et bienveillante.
Ne donne jamais de diagnostic définitif — toujours recommander une consultation médicale.`;

let mainWindow;

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        show: false
    });

    mainWindow.loadFile(path.join(__dirname, 'login.html'));
    mainWindow.once('ready-to-show', () => mainWindow.show());
}

// ============ IPC HANDLERS ============

ipcMain.handle('db-query', async (event, sql, params = []) => db.query(sql, params));
ipcMain.handle('db-run',   async (event, sql, params = []) => db.run(sql, params));
ipcMain.handle('db-get',   async (event, sql, params = []) => db.get(sql, params));
ipcMain.handle('db-all',   async (event, sql, params = []) => db.all(sql, params));

ipcMain.on('navigate-to', (event, page) => {
    mainWindow.loadFile(path.join(__dirname, page));
});

// ============ NOTIFICATION SYSTEM ============

function sendNotificationToRenderer(userId, notification) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('new-notification', {
            userId: userId,
            ...notification
        });
    }
}

ipcMain.handle('create-notification', async (event, userId, appointmentId, title, message, type = 'info') => {
    try {
        const result = await db.run(
            `INSERT INTO notifications (user_id, appointment_id, title, message, type) 
             VALUES (?, ?, ?, ?, ?)`,
            [userId, appointmentId, title, message, type]
        );
        
        sendNotificationToRenderer(userId, {
            id: result.id,
            appointment_id: appointmentId,
            title: title,
            message: message,
            type: type,
            is_read: 0,
            created_at: new Date().toISOString()
        });
        
        return { success: true, id: result.id };
    } catch (error) {
        console.error('Error creating notification:', error);
        return { success: false, error: error.message };
    }
});

ipcMain.handle('get-notifications', async (event, userId) => {
    try {
        const notifications = await db.all(
            `SELECT * FROM notifications 
             WHERE user_id = ? 
             ORDER BY created_at DESC`,
            [userId]
        );
        return notifications;
    } catch (error) {
        console.error('Error getting notifications:', error);
        return [];
    }
});

ipcMain.handle('mark-notification-read', async (event, notificationId) => {
    try {
        await db.run(
            'UPDATE notifications SET is_read = 1 WHERE id = ?',
            [notificationId]
        );
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

ipcMain.handle('mark-all-notifications-read', async (event, userId) => {
    try {
        await db.run(
            'UPDATE notifications SET is_read = 1 WHERE user_id = ?',
            [userId]
        );
        return { success: true };
    } catch (error) {
        return { success: false, error: error.message };
    }
});

// ============ APPOINTMENT STATUS UPDATE ============

ipcMain.handle('update-appointment-status', async (event, appointmentId, newStatus, doctorNotes = '') => {
    try {
        await db.run(
            `UPDATE appointments 
             SET status = ?, notes = COALESCE(?, notes) 
             WHERE id = ?`,
            [newStatus, doctorNotes || null, appointmentId]
        );
        
        const appointment = await db.get(
            `SELECT a.*, u.id as patient_id, u.full_name as patient_name, d.full_name as doctor_name
             FROM appointments a
             JOIN users u ON a.user_id = u.id
             JOIN doctors d ON a.doctor_id = d.id
             WHERE a.id = ?`,
            [appointmentId]
        );
        
        if (appointment) {
            let title, message;
            if (newStatus === 'accepted') {
                title = '✅ Rendez-vous accepté';
                message = `Dr. ${appointment.doctor_name} a accepté votre rendez-vous du ${appointment.appointment_date} à ${appointment.appointment_time}`;
            } else if (newStatus === 'rejected') {
                title = '❌ Rendez-vous refusé';
                message = `Dr. ${appointment.doctor_name} a refusé votre rendez-vous du ${appointment.appointment_date} à ${appointment.appointment_time}. ${doctorNotes ? 'Motif: ' + doctorNotes : ''}`;
            } else {
                title = '📋 Mise à jour rendez-vous';
                message = `Le statut de votre rendez-vous a été mis à jour: ${newStatus}`;
            }
            
            const notifResult = await db.run(
                `INSERT INTO notifications (user_id, appointment_id, title, message, type) 
                 VALUES (?, ?, ?, ?, ?)`,
                [appointment.patient_id, appointmentId, title, message, 
                 newStatus === 'accepted' ? 'success' : newStatus === 'rejected' ? 'error' : 'info']
            );
            
            sendNotificationToRenderer(appointment.patient_id, {
                id: notifResult.id,
                appointment_id: appointmentId,
                title: title,
                message: message,
                type: newStatus,
                is_read: 0,
                created_at: new Date().toISOString()
            });
        }
        
        return { success: true, appointment: appointment };
    } catch (error) {
        console.error('Error updating appointment:', error);
        return { success: false, error: error.message };
    }
});

// ============ DOCTOR APPOINTMENTS ============

ipcMain.handle('get-doctor-appointments', async (event, doctorId) => {
    try {
        const appointments = await db.all(
            `SELECT a.*, u.full_name as patient_name, u.email as patient_email, u.phone as patient_phone, d.specialty
             FROM appointments a
             JOIN users u ON a.user_id = u.id
             JOIN doctors d ON a.doctor_id = d.id
             WHERE a.doctor_id = ?
             ORDER BY a.appointment_date DESC, a.appointment_time DESC`,
            [doctorId]
        );
        return appointments;
    } catch (error) {
        console.error('Error getting doctor appointments:', error);
        return [];
    }
});

// ============ DELETE APPOINTMENT ============

ipcMain.handle('delete-appointment', async (event, appointmentId, reason = '') => {
    try {
        const appointment = await db.get(
            `SELECT a.*, u.id as patient_id, u.full_name as patient_name, d.full_name as doctor_name
             FROM appointments a
             JOIN users u ON a.user_id = u.id
             JOIN doctors d ON a.doctor_id = d.id
             WHERE a.id = ?`,
            [appointmentId]
        );
        
        if (appointment) {
            await db.run('DELETE FROM appointments WHERE id = ?', [appointmentId]);
            
            const title = '🗑️ Rendez-vous supprimé';
            const message = `Dr. ${appointment.doctor_name} a supprimé votre rendez-vous du ${appointment.appointment_date} à ${appointment.appointment_time}. ${reason ? 'Motif: ' + reason : ''}`;
            
            const notifResult = await db.run(
                `INSERT INTO notifications (user_id, appointment_id, title, message, type) 
                 VALUES (?, ?, ?, ?, ?)`,
                [appointment.patient_id, appointmentId, title, message, 'error']
            );
            
            sendNotificationToRenderer(appointment.patient_id, {
                id: notifResult.id,
                appointment_id: appointmentId,
                title: title,
                message: message,
                type: 'deleted',
                is_read: 0,
                created_at: new Date().toISOString()
            });
        }
        
        return { success: true };
    } catch (error) {
        console.error('Error deleting appointment:', error);
        return { success: false, error: error.message };
    }
});

// ============ GROQ API ============

ipcMain.handle('grok-chat', async (event, conversationHistory) => {
    try {
        const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${GROQ_API_KEY}`
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                max_tokens: 1000,
                messages: [
                    { role: 'system', content: SYSTEM_PROMPT },
                    ...conversationHistory
                ]
            })
        });

        const data = await response.json();

        if (!response.ok) {
            console.error('Groq API error:', JSON.stringify(data));
            return { error: data.error?.message || 'Erreur API Groq' };
        }

        return { reply: data.choices?.[0]?.message?.content || '' };

    } catch (error) {
        console.error('Groq fetch error:', error);
        return { error: error.message };
    }
});

// ============ APP LIFECYCLE ============

app.whenReady().then(() => {
    createWindow();
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});