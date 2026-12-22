// Moved out of stamped-app-es.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: 'Pausar vídeo',
                play: 'Reproducir vídeo',
                question: 'Pregunta {n} de {total}',
                correct: '¡Correcto! ',
                wrong: 'Casi. ',
                next: 'Siguiente',
                seeStamp: 'Ver tu sello',
                done: 'Listo',
                perfect: '¡Puntuación perfecta!',
                yourScore: 'Has acertado {score} de {total}.',
                more: 'La app tiene 288 quizzes y 2.880 preguntas.',
                playAgain: 'Jugar otra vez',
                intro: 'Pruébalo. Tres preguntas.',
                ranks: ['TURISTA', 'VIAJERO', 'LOCAL', 'EXPERTO'],
                questions: [
                    { q: '¿Cuántas plantas tiene el Flatiron Building?', options: ['16', '22', '31'], answer: 1,
                      note: '22 plantas, terminado en 1902.' },
                    { q: '¿Quién diseñó la Casa de la Cascada (Fallingwater)?', options: ['Le Corbusier', 'Frank Lloyd Wright', 'Frank Gehry'], answer: 1,
                      note: 'Frank Lloyd Wright, sobre una cascada en Pensilvania.' },
                    { q: '¿Quién diseñó la Ópera de Sídney?', options: ['Zaha Hadid', 'Renzo Piano', 'Jørn Utzon'], answer: 2,
                      note: 'Jørn Utzon, arquitecto danés, ganó el concurso de diseño en 1957.' }
                ]
            };
