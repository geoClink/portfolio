// Moved out of stamped-app-de.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: 'Video pausieren',
                play: 'Video abspielen',
                question: 'Frage {n} von {total}',
                correct: 'Richtig. ',
                wrong: 'Leider falsch. ',
                next: 'Weiter',
                seeStamp: 'Zu deinem Stempel',
                done: 'Fertig',
                perfect: 'Volle Punktzahl.',
                yourScore: 'Du hast {score} von {total} richtig.',
                more: 'Die App hat 288 Quizze mit 2.880 Fragen.',
                playAgain: 'Noch mal spielen',
                intro: "Probier's aus. Drei Fragen.",
                ranks: ['TOURIST', 'REISENDER', 'KENNER', 'EXPERTE'],
                questions: [
                    { q: 'Wie viele Stockwerke hat das Flatiron Building?', options: ['16', '22', '31'], answer: 1,
                      note: '22 Stockwerke, fertiggestellt 1902.' },
                    { q: 'Wer hat Fallingwater entworfen?', options: ['Le Corbusier', 'Frank Lloyd Wright', 'Frank Gehry'], answer: 1,
                      note: 'Frank Lloyd Wright, über einem Wasserfall in Pennsylvania.' },
                    { q: 'Wer hat das Sydney Opera House entworfen?', options: ['Zaha Hadid', 'Renzo Piano', 'Jørn Utzon'], answer: 2,
                      note: 'Jørn Utzon, ein dänischer Architekt, gewann 1957 den Wettbewerb.' }
                ]
            };
