// 초성·중성·종성의 상대 길이를 음절 안에 배분한다.
function cue(ch) {
  const n = ch.charCodeAt(0) - 44032;
  if (n >= 0 && n < 11172) {
    const vowel = [
      3, 2, 3, 2, 4, 2, 4, 2, 5, 3, 2, 2, 5, 6, 4, 2, 2, 6, 4, 2, 2,
    ][Math.floor(n / 28) % 21];
    return [
      /[ㅁㅂㅃㅍ]/.test(
        "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"[Math.floor(n / 588)],
      )
        ? 1
        : [2, 5].includes(Math.floor(n / 588))
          ? 7
          : [9, 10, 12, 13, 14].includes(Math.floor(n / 588))
            ? 2
            : vowel,
      vowel,
      [16, 17, 18, 14].includes(n % 28)
        ? 1
        : [4, 8].includes(n % 28)
          ? 7
          : vowel,
    ];
  }
  const v = /[mpb]/i.test(ch)
    ? 1
    : /[ouw]/i.test(ch)
      ? 5
      : /[ae]/i.test(ch)
        ? 3
        : /[a-z0-9]/i.test(ch)
          ? 2
          : 0;
  return [v, v, v];
}
function schedule(text, segments) {
  let time = 0,
    frames = [];
  function add(ch, i, start, end, accent) {
    let [a, b, c] = cue(ch);
    if (b === 5 && a === 5 && frames.at(-1)?.c !== 5) a = 8;
    frames.push({ i, start, end, accent, a, b, c });
    time = end;
  }
  if (segments?.length) {
    let i = 0;
    for (const [part, start, end, accent] of segments) {
      const step = (end - start) / part.length;
      for (let j = 0; j < part.length; j++)
        add(
          part[j],
          i++,
          start + j * step,
          start + (j + 1) * step,
          j >= part.length - 2 ? accent : 0,
        );
    }
  } else {
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      add(
        ch,
        i,
        time,
        time +
          (/^오[!?.,…~]*$/.test(text) && i === 0
            ? 470
            : /\s/.test(ch)
              ? 55
              : /[.!?。！？]/.test(ch)
                ? 380
                : /[,，]/.test(ch)
                  ? 180
                  : /[a-z]/i.test(ch)
                    ? 91
                    : 185),
        /[?？]/.test(text.slice(i + 1, i + 4))
          ? 2
          : /[!！]/.test(text.slice(i + 1, i + 4))
            ? 1
            : 0,
      );
    }
  }
  return { frames, time };
}

export { schedule, cue };
