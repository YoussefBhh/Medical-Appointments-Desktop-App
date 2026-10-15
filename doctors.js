let selectedDoctorId = null;

const currentUser = JSON.parse(localStorage.getItem('currentUser'));
if (!currentUser) {
    window.location.href = 'login.html';
}

if (currentUser.role === 'doctor') {
    window.location.href = 'admin dashboard.html';
}

async function loadDoctors() {
    try {
        const doctors = await window.electronAPI.dbAll('SELECT * FROM doctors');
        const container = document.getElementById('doctorsList');
        
        container.innerHTML = doctors.map(doctor => `
            <div class="doctor-card">
                <div class="doctor-avatar">👨‍⚕️</div>
                <div class="doctor-info">
                    <h3>${doctor.full_name}</h3>
                    <p class="specialty">🏥 ${doctor.specialty}</p>
                    <p class="schedule">📅 ${doctor.schedule}</p>
                    <p class="phone">📞 ${doctor.phone}</p>
                </div>
                <button class="btn-appointment" onclick="openAppointmentModal(${doctor.id}, '${doctor.full_name}', '${doctor.specialty}')">
                    Prendre RDV
                </button>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Erreur chargement médecins:', error);
    }
}

function openAppointmentModal(doctorId, doctorName, specialty) {
    selectedDoctorId = doctorId;
    document.getElementById('doctorInfo').innerHTML = `
        <p><strong>Médecin :</strong> ${doctorName}</p>
        <p><strong>Spécialité :</strong> ${specialty}</p>
    `;
    document.getElementById('appointmentModal').style.display = 'block';
}

function closeModal() {
    document.getElementById('appointmentModal').style.display = 'none';
    selectedDoctorId = null;
}

document.getElementById('appointmentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    if (!currentUser) {
        window.location.href = 'login.html';
        return;
    }
    
    const date = document.getElementById('appointmentDate').value;
    const time = document.getElementById('appointmentTime').value;
    const notes = document.getElementById('notes').value;
    const messageDiv = document.getElementById('message');
    
    try {
        const result = await window.electronAPI.dbRun(
            `INSERT INTO appointments (user_id, doctor_id, appointment_date, appointment_time, notes, status) 
             VALUES (?, ?, ?, ?, ?, ?)`,
            [currentUser.id, selectedDoctorId, date, time, notes, 'pending']
        );
        
        await window.electronAPI.createNotification(
            currentUser.id,
            result.id,
            '📅 Rendez-vous enregistré',
            `Votre rendez-vous du ${date} à ${time} a été enregistré et est en attente de confirmation par le médecin.`,
            'info'
        );
        
        messageDiv.className = 'message success';
        messageDiv.textContent = 'Rendez-vous pris avec succès ! En attente de confirmation du médecin.';
        closeModal();
        document.getElementById('appointmentForm').reset();
        
        setTimeout(() => {
            messageDiv.textContent = '';
        }, 5000);
        
    } catch (error) {
        messageDiv.className = 'message error';
        messageDiv.textContent = 'Erreur : ' + error.message;
    }
});

function goBack() {
    window.location.href = 'menu.html';
}

loadDoctors();

window.onclick = function(event) {
    const modal = document.getElementById('appointmentModal');
    if (event.target === modal) {
        closeModal();
    }
}