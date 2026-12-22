// Moved out of stamped-app-fr.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: 'Mettre la vidéo en pause',
                play: 'Lire la vidéo',
                question: 'Question {n} sur {total}',
                correct: 'Bonne réponse ! ',
                wrong: 'Presque. ',
                next: 'Suivant',
                seeStamp: 'Voir votre tampon',
                done: 'Terminé',
                perfect: 'Sans faute !',
                yourScore: 'Vous avez obtenu {score} sur {total}.',
                more: 'L’app compte 288 quiz et 2 880 questions.',
                playAgain: 'Rejouer',
                intro: 'Essayez. Trois questions.',
                ranks: ['TOURISTE', 'VOYAGEUR', 'LOCAL', 'EXPERT'],
                questions: [
                    { q: 'Combien d’étages compte le Flatiron Building ?', options: ['16', '22', '31'], answer: 1,
                      note: '22 étages, achevé en 1902.' },
                    { q: 'Qui a conçu Fallingwater ?', options: ['Le Corbusier', 'Frank Lloyd Wright', 'Frank Gehry'], answer: 1,
                      note: 'Frank Lloyd Wright, au-dessus d’une cascade en Pennsylvanie.' },
                    { q: 'Qui a conçu l’Opéra de Sydney ?', options: ['Zaha Hadid', 'Renzo Piano', 'Jørn Utzon'], answer: 2,
                      note: 'Jørn Utzon, un architecte danois, a remporté le concours de design en 1957.' }
                ]
            };
