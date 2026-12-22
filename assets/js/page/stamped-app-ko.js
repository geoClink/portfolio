// Moved out of stamped-app-ko.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: '동영상 일시정지',
                play: '동영상 재생',
                question: '{total}문제 중 {n}번째',
                correct: '정답이에요! ',
                wrong: '아쉬워요. ',
                next: '다음',
                seeStamp: '스탬프 보기',
                done: '완료',
                perfect: '만점이에요!',
                yourScore: '{total}문제 중 {score}문제를 맞혔어요.',
                more: '앱에는 288개의 퀴즈와 2,880개의 문제가 있어요.',
                playAgain: '다시 하기',
                intro: '직접 해 보세요. 3문제예요.',
                ranks: ['관광객', '여행자', '현지인', '전문가'],
                questions: [
                    { q: '플랫아이언 빌딩은 몇 층일까요?', options: ['16', '22', '31'], answer: 1,
                      note: '22층, 1902년에 완공됐어요.' },
                    { q: '낙수장(Fallingwater)은 누가 설계했을까요?', options: ['르 코르뷔지에', '프랭크 로이드 라이트', '프랭크 게리'], answer: 1,
                      note: '프랭크 로이드 라이트가 펜실베이니아의 폭포 위에 지었어요.' },
                    { q: '시드니 오페라 하우스는 누가 설계했을까요?', options: ['자하 하디드', '렌초 피아노', '예른 웃손'], answer: 2,
                      note: '덴마크 건축가 예른 웃손이 1957년 설계 공모전에서 우승했어요.' }
                ]
            };
