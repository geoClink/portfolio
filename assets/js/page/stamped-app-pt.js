// Moved out of stamped-app-pt.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: 'Pausar vídeo',
                play: 'Reproduzir vídeo',
                question: 'Pergunta {n} de {total}',
                correct: 'Correto! ',
                wrong: 'Quase. ',
                next: 'Próxima',
                seeStamp: 'Ver seu carimbo',
                done: 'Concluir',
                perfect: 'Pontuação perfeita!',
                yourScore: 'Você acertou {score} de {total}.',
                more: 'O app tem 288 quizzes e 2.880 perguntas.',
                playAgain: 'Jogar de novo',
                intro: 'Experimente. Três perguntas.',
                ranks: ['TURISTA', 'VIAJANTE', 'LOCAL', 'ESPECIALISTA'],
                questions: [
                    { q: 'Quantos andares tem o Flatiron Building?', options: ['16', '22', '31'], answer: 1,
                      note: '22 andares, concluído em 1902.' },
                    { q: 'Quem projetou a Casa da Cascata (Fallingwater)?', options: ['Le Corbusier', 'Frank Lloyd Wright', 'Frank Gehry'], answer: 1,
                      note: 'Frank Lloyd Wright, sobre uma cachoeira na Pensilvânia.' },
                    { q: 'Quem projetou a Ópera de Sydney?', options: ['Zaha Hadid', 'Renzo Piano', 'Jørn Utzon'], answer: 2,
                      note: 'Jørn Utzon, arquiteto dinamarquês, venceu o concurso de projeto em 1957.' }
                ]
            };
