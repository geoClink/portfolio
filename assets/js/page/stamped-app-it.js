// Moved out of stamped-app-it.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: 'Metti in pausa il video',
                play: 'Riproduci il video',
                question: 'Domanda {n} di {total}',
                correct: 'Giusto! ',
                wrong: 'Quasi. ',
                next: 'Avanti',
                seeStamp: 'Vedi il tuo timbro',
                done: 'Fatto',
                perfect: 'Punteggio perfetto!',
                yourScore: 'Hai indovinato {score} su {total}.',
                more: 'L’app ha 288 quiz e 2.880 domande.',
                playAgain: 'Gioca ancora',
                intro: 'Provalo. Tre domande.',
                ranks: ['TURISTA', 'VIAGGIATORE', 'LOCALE', 'ESPERTO'],
                questions: [
                    { q: 'Quanti piani è alto il Flatiron Building?', options: ['16', '22', '31'], answer: 1,
                      note: '22 piani, completato nel 1902.' },
                    { q: 'Chi ha progettato Fallingwater?', options: ['Le Corbusier', 'Frank Lloyd Wright', 'Frank Gehry'], answer: 1,
                      note: 'Frank Lloyd Wright, sopra una cascata in Pennsylvania.' },
                    { q: 'Chi ha progettato il Teatro dell’Opera di Sydney?', options: ['Zaha Hadid', 'Renzo Piano', 'Jørn Utzon'], answer: 2,
                      note: 'Jørn Utzon, architetto danese, vinse il concorso di progettazione nel 1957.' }
                ]
            };
