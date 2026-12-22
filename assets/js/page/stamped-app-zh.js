// Moved out of stamped-app-zh.html so the site's CSP can drop 'unsafe-inline'.
            // Every piece of text assets/js/stamped-app.js puts on the page.
            // build_translations.py swaps this block for each language.
            window.stampedCopy = {
                pause: '暂停视频',
                play: '播放视频',
                question: '第 {n} 题（共 {total} 题）',
                correct: '答对了！',
                wrong: '差一点。',
                next: '下一题',
                seeStamp: '查看你的印章',
                done: '完成',
                perfect: '满分！',
                yourScore: '你答对了 {score} 题，共 {total} 题。',
                more: '应用内有 288 套测验、2,880 道题。',
                playAgain: '再玩一次',
                intro: '试一试，只有三道题。',
                ranks: ['游客', '旅行者', '本地人', '专家'],
                questions: [
                    { q: '熨斗大厦有多少层？', options: ['16', '22', '31'], answer: 1,
                      note: '22 层，1902 年建成。' },
                    { q: '流水别墅是谁设计的？', options: ['勒·柯布西耶', '弗兰克·劳埃德·赖特', '弗兰克·盖里'], answer: 1,
                      note: '弗兰克·劳埃德·赖特，建在宾夕法尼亚州的一处瀑布之上。' },
                    { q: '悉尼歌剧院是谁设计的？', options: ['扎哈·哈迪德', '伦佐·皮亚诺', '约恩·乌松'], answer: 2,
                      note: '丹麦建筑师约恩·乌松，1957 年赢得设计竞赛。' }
                ]
            };
