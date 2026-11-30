const express = require('express');
const router = express.Router();

// Mostrar la interfaz del chat con filtros
router.get('/', (req, res) => {
    const db = req.app.get('db');
    const mi_id = req.session.usuario_id;
    const grupo_id = req.session.grupo_id;
    const filtro = req.query.filtro || 'todos';

    // Obtener usuarios que pertenecen al MISMO grupo
    db.all('SELECT * FROM usuarios WHERE grupo_id = ?', [grupo_id], (err, usuarios) => {
        if (err) return res.status(500).send("Error de BD");

        let queryMensajes = `
            SELECT m.*, e.nombre AS emisor_nombre 
            FROM mensajes m
            JOIN usuarios e ON m.emisor_id = e.id
        `;
        let params = [];

        if (filtro === 'grupo') {
            queryMensajes += ' WHERE m.grupo_id = ?';
            params = [grupo_id];
        } else if (filtro === 'privados') {
            queryMensajes += ' WHERE m.grupo_id IS NULL AND (m.emisor_id = ? OR m.receptor_id = ?)';
            params = [mi_id, mi_id];
        } else if (filtro === 'enviados') {
            queryMensajes += ' WHERE m.emisor_id = ?';
            params = [mi_id];
        } else {
            // 'todos': mensajes del grupo + privados en los que participo
            queryMensajes += ' WHERE m.grupo_id = ? OR m.emisor_id = ? OR m.receptor_id = ?';
            params = [grupo_id, mi_id, mi_id];
        }

        queryMensajes += ' ORDER BY m.id ASC';

        db.all(queryMensajes, params, (err2, mensajes) => {
            if (err2) return res.status(500).send("Error al cargar mensajes");
            res.render('chat', {
                title: 'Mensajería del Grupo',
                usuarios,
                mensajes,
                mi_id,
                filtro
            });
        });
    });
});

// Procesar el envío de un mensaje
router.post('/', (req, res) => {
    const db = req.app.get('db');
    const { contenido, receptor_id } = req.body;
    const emisor_id = req.session.usuario_id;
    const grupo_id = req.session.grupo_id;

    if (receptor_id === 'grupo') {
        db.run(
            'INSERT INTO mensajes (contenido, emisor_id, receptor_id, grupo_id) VALUES (?, ?, NULL, ?)',
            [contenido, emisor_id, grupo_id],
            (err) => {
                if (err) return res.status(500).send('Error al enviar mensaje de grupo');
                res.redirect('/mensajes');
            }
        );
    } else {
        db.run(
            'INSERT INTO mensajes (contenido, emisor_id, receptor_id, grupo_id) VALUES (?, ?, ?, NULL)',
            [contenido, emisor_id, receptor_id],
            (err) => {
                if (err) return res.status(500).send('Error al enviar mensaje privado');
                res.redirect('/mensajes');
            }
        );
    }
});

module.exports = router;