// Moved out of stamped-app-ja.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: '動画を一時停止',
                play: '動画を再生',
                question: '第{n}問（全{total}問）',
                correct: '正解！',
                wrong: '残念。',
                next: '次へ',
                seeStamp: 'スタンプを見る',
                done: '結果',
                perfect: '満点です。',
                yourScore: '{total}問中{score}問正解。',
                more: 'アプリには288のクイズ、2,880問があります。',
                playAgain: 'もう一度',
                intro: '3問だけ、挑戦してみよう。',
                ranks: ['旅行者', 'トラベラー', '地元通', 'エキスパート'],
                questions: [
                    { q: 'フラットアイアン・ビルは何階建て？', options: ['16', '22', '31'], answer: 1,
                      note: '22階建てで、1902年に完成しました。' },
                    { q: '落水荘（フォーリングウォーター）を設計したのは？', options: ['ル・コルビュジエ', 'フランク・ロイド・ライト', 'フランク・ゲーリー'], answer: 1,
                      note: 'フランク・ロイド・ライト。ペンシルベニア州の滝の上に建っています。' },
                    { q: 'シドニー・オペラハウスを設計したのは？', options: ['ザハ・ハディド', 'レンゾ・ピアノ', 'ヨーン・ウツソン'], answer: 2,
                      note: 'デンマークの建築家ヨーン・ウツソン。1957年に設計競技で選ばれました。' }
                ]
            };
