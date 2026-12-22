// Moved out of stamped-app.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: 'Pause video',
                play: 'Play video',
                question: 'Question {n} of {total}',
                correct: 'Correct. ',
                wrong: 'Not quite. ',
                next: 'Next',
                seeStamp: 'See your stamp',
                done: 'Done',
                perfect: 'Perfect score.',
                yourScore: 'You got {score} of {total}.',
                more: 'The app has 288 quizzes and 2,880 questions.',
                playAgain: 'Play again',
                intro: 'Try it. Three questions.',
                ranks: ['TOURIST', 'TRAVELER', 'LOCAL', 'EXPERT'],
                questions: [
                    { q: 'How many stories tall is the Flatiron Building?', options: ['16', '22', '31'], answer: 1,
                      note: '22 stories, finished in 1902.' },
                    { q: 'Who designed Fallingwater?', options: ['Le Corbusier', 'Frank Lloyd Wright', 'Frank Gehry'], answer: 1,
                      note: 'Frank Lloyd Wright, over a waterfall in Pennsylvania.' },
                    { q: 'Who designed the Sydney Opera House?', options: ['Zaha Hadid', 'Renzo Piano', 'Jørn Utzon'], answer: 2,
                      note: 'Jørn Utzon, a Danish architect, won the design contest in 1957.' }
                ]
            };
