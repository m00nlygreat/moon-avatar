const labels = [
  "미소",
  "ㅁ · ㅂ · ㅍ",
  "이 · 에",
  "아 · 야",
  "어 · 으",
  "오 · 요",
  "우 · 유",
  "ㄹ · ㄴ",
  "열린 오",
];
// 입꼬리 위쪽의 시작점, 입꼬리 높이, 아래턱 위치, 치열 끝 위치, 윗니 노출 높이.
const sets = [
  {
    name: "나직하게",
    closed: "C497 691 584 686 638 662",
    poses: {
      2: [626, 663, 26, 419, 711, 626],
      3: [624, 34, 732],
      4: [603, 30, 721],
      7: [617, 32, 725],
    },
  },
  {
    name: "일상 대화",
    closed: "C503 691 594 685 657 658",
    poses: {
      2: [636, 658, 34, 421, 720, 651],
      3: [629, 47, 746],
      4: [600, 40, 734],
      7: [620, 43, 740],
    },
  },
  {
    name: "또렷하게",
    closed: "C516 692 610 680 679 657",
    poses: {
      2: [655, 656, 39, 424, 723, 663],
      3: [646, 54, 753],
      4: [615, 46, 740],
      7: [636, 49, 747],
    },
  },
  {
    name: "힘주어 말하기",
    closed: "C502 690 602 684 668 662",
    poses: {
      2: [622, 665, 50, 428, 737, 636],
      3: [616, 62, 758],
      4: [592, 54, 748],
      7: [608, 57, 753],
    },
  },
];
// 윗입술에서 짧게 돌아 아래턱 쪽으로 길게 풀리는 입꼬리.
function lipCurve(x, y, height, lower, bottom) {
  const reach = (x - 410) * 0.39;
  const turn = height * 0.73;
  const start = x - 5;
  const end = x - reach * 0.13;
  const low = y + height * 0.91;
  const slope = ((bottom - low) / (end - lower)) * 1.18;
  return (
    "C" +
    (410 + reach) +
    " 692 " +
    (start - reach) +
    " " +
    (y + 0.17 * reach) +
    " " +
    start +
    " " +
    y +
    " C" +
    (start + turn) +
    " " +
    (y - 0.17 * turn) +
    " " +
    (end + turn * 1.45) +
    " " +
    (low - slope * turn * 1.45) +
    " " +
    end +
    " " +
    low +
    " C" +
    (end - reach * 0.66) +
    " " +
    (low + slope * reach * 0.66) +
    " " +
    (lower + reach * 0.68) +
    " " +
    (bottom + 3)
  );
}

const lipY = 683;
const rim =
  'stroke="#090908" stroke-width="9.5" stroke-linecap="round" stroke-linejoin="round"';
const path = (d, fill = "none", stroke = rim) =>
  '<path d="' + d + '" fill="' + fill + '" ' + stroke + "/>";

// 앞니에서 어금니로 갈수록 치아 폭과 기울기를 달리한다.
function teethAlongLip(x, force) {
  const nodes = force
    ? [0, 0.26, 0.54, 0.84, 1.15]
    : [0, 0.17, 0.36, 0.57, 0.8, 1.04];
  const points = nodes.map((t) => {
    const px = 410 + (x - 410) * t;
    const tilt = 0.36 - 0.27 * t;
    const h = 96;
    return [px - tilt * 30, lipY - 45, px + tilt * h, lipY + h];
  });
  let row = "";
  for (let i = 1; i < points.length; i++) {
    const [a, b, c, d] = points[i - 1],
      [e, f, g, h] = points[i];
    const bend = 0;
    row += path(
      "M" +
        a +
        " " +
        b +
        " L" +
        e +
        " " +
        f +
        " Q" +
        (g + 2) +
        " " +
        (h - 6) +
        " " +
        g +
        " " +
        h +
        " Q" +
        (c + g) / 2 +
        " " +
        ((d + h) / 2 + bend) +
        " " +
        c +
        " " +
        d +
        " Q" +
        (c - 3) +
        " " +
        (d - 5) +
        " " +
        a +
        " " +
        b +
        "Z",
      "#fff8e8",
      'stroke="#100e0d" stroke-width="5.8" stroke-linejoin="round"',
    );
  }
  return row;
}
function draw(index, id, preview = false, set = 1, surprise = 0) {
  const style = sets[set];
  const skin = (d) =>
    preview
      ? ""
      : path(d + " L485 775 727 759 727 609 370 605 350 596Z", "#fec50d", "") +
        path(d);
  if (index === 0) return path("M410 696 C512 700 601 684 646 651");
  const upper = "M338 601 C310 650 308 676 410 683";
  if (index === 1)
    return (
      skin(upper + " C390 735 449 721 459 780") +
      path("M410 683 " + style.closed)
    );
  if (index === 5 && surprise) {
    // 볼에서 턱까지 이어지는 윤곽과 입꼬리를 같은 기준점에서 움직인다.
    const scale = 0.65 + 0.35 * surprise;
    const x = 408 - 6 * surprise;
    const y = 694 + 3 * surprise;
    const lip = x - 32 * scale - 16;
    const chin = y + 29 * scale + 14;
    const outline =
      `M338 601 C317 650 312 680 ${lip} ${y + 4} ` +
      `C${lip + 5} ${chin - 10} 390 ${chin} 416 ${chin + 3} ` +
      `Q451 ${chin + 7} 459 780`;
    return (
      skin(outline) +
      `<g transform="translate(${x} ${y - 8}) scale(${scale}) translate(15 0) scale(-1 1)">` +
      path(
        "M-28 12 C-29 -10 4 -30 43 -21 C22 -20 13 -14 9 2 C5 20 -3 27 -15 26 C-23 25 -28 20 -28 12Z",
        "#100d0f",
        'stroke="#100d0f" stroke-width="4" stroke-linejoin="round"',
      ) +
      "</g>"
    );
  }
  // 모은 입술은 얼굴 윤곽을 끊지 않는다. 작은 입 안쪽만 따로 그린다.
  if (index === 5 || index === 6) {
    const tight = index === 6;
    const outline = tight
      ? "M338 601 C326 626 319 645 306 659 C284 680 320 693 370 697 C375 728 390 738 425 741 Q451 746 459 780"
      : "M338 601 C325 630 324 643 315 658 C294 684 350 694 384 697 C386 733 402 743 431 744 Q453 748 459 780";
    const openings = tight
      ? [
          "M395 676 C407 677 421 685 420 698 C419 707 404 710 397 703 Q387 692 395 676Z",
          "M392 672 C401 669 428 684 425 701 C422 713 402 711 396 703 Q389 692 392 672Z",
          "M392 671 C412 668 435 686 429 705 C424 716 400 712 396 704 Q386 688 392 671Z",
          "M390 669 C405 665 441 683 433 706 C428 720 401 714 394 705 Q384 688 390 669Z",
        ]
      : [
          "M417 675 C433 674 462 687 457 705 C454 718 431 717 422 710 Q409 697 417 675Z",
          "M413 669 C426 665 466 677 465 702 C464 720 434 721 422 714 C412 706 408 680 413 669Z",
          "M411 665 C432 660 474 676 472 705 C471 724 437 727 421 715 Q405 701 411 665Z",
          "M409 665 C426 655 482 673 480 703 C478 726 442 733 420 717 Q404 704 409 665Z",
        ];
    const pivot = tight ? "408 691" : "440 692";
    return (
      skin(outline) +
      '<g transform="rotate(-25 ' +
      pivot +
      ')">' +
      path(
        openings[set],
        "#241317",
        'stroke="#100d0f" stroke-width="6" stroke-linejoin="round"',
      ) +
      "</g>"
    );
  }
  // 열린 오에서는 뒤로 들어간 아래턱 사이로 윗니가 잠깐 드러난다.
  if (index === 8) {
    const bottom = [712, 718, 722, 726][set];
    const end = [505, 525, 539, 552][set];
    const upper = "M338 601 C317 651 306 681 411 680";
    const outline =
      upper +
      " Q446 696 423 " +
      bottom +
      " C417 " +
      (bottom + 14) +
      " 453 744 459 780";
    const d =
      "M411 680 " +
      lipCurve(end - 14, 669, bottom - 685, 423, bottom + 10) +
      " 423 " +
      bottom +
      " Q446 696 411 680Z";
    const teeth = path(
      "M425 657 L495 655 L503 687 Q486 696 469 692 Q453 700 437 695Z M462 665 L469 692",
      "#fff8e8",
      'stroke="#110d0c" stroke-width="5"',
    );
    const tongue = path(
      "M456 761 Q479 " +
        (bottom - 31) +
        " " +
        (end + 9) +
        " " +
        bottom +
        " L530 770Z",
      "#bd625b",
      "",
    );
    return (
      skin(outline) +
      '<defs><clipPath id="' +
      id +
      '">' +
      path(d, "black", "") +
      "</clipPath></defs>" +
      path(d, "#211117", "") +
      '<g clip-path="url(#' +
      id +
      ')">' +
      teeth +
      tongue +
      "</g>" +
      path(d)
    );
  }
  if (index === 2) {
    const [cx, cy, height, lower, openY, x] = style.poses[index];
    const bottom = 683 + (openY - 683) * 0.63;
    const line = lipCurve(cx, cy, height, lower, bottom);
    const outline =
      upper +
      " Q438 700 " +
      lower +
      " " +
      bottom +
      " C408 " +
      (bottom + 24) +
      " 451 744 459 780";
    const d =
      "M410 683 " + line + " " + lower + " " + bottom + " Q438 700 410 683Z";
    return (
      skin(outline) +
      '<defs><clipPath id="' +
      id +
      '">' +
      path(d, "black", "") +
      "</clipPath></defs>" +
      path(d, "#fff8e8", "") +
      '<g clip-path="url(#' +
      id +
      ')">' +
      teethAlongLip(x, set === 3) +
      "</g>" +
      path(d)
    );
  }
  // 윗니 앞쪽을 기준으로 입 안쪽의 좌표를 잡는다. 아랫입술이 윗니보다 뒤로 들어간다.
  // 아랫입술은 앞니 가까이에서 시작해 중앙에서 가장 낮아진다.
  const [cx, height, bottom] = style.poses[index];
  const width = cx - 410 + height * 0.83;
  const sx = width / 270;
  const sy = ((bottom - 683) * 0.7) / 40;
  const px = (n) => 410 + n * sx;
  const py = (n) => 683 + n * sy;
  const outline =
    upper +
    " Q419 " +
    py(27) +
    " " +
    px(54) +
    " " +
    py(11) +
    " Q" +
    px(68) +
    " " +
    py(13) +
    " " +
    px(73) +
    " " +
    py(24) +
    " C" +
    px(44) +
    " " +
    py(25) +
    " 440 732 455 741 C463 746 456 758 459 780";
  const opening =
    "M0 0 C94 1 173 -20 223 -32 C252 -39 270 -29 270 -11 C269 14 208 37 158 37 C117 37 94 26 73 24 Q68 13 54 11 Q12 27 0 0Z";
  const enamel =
    "M0 0 Q9 27 54 11 Q78 24 113 7 Q140 21 169 -3 Q195 8 217 -15 Q244 -6 259 -31 L260 -65 H0Z";
  const tongue =
    index === 7
      ? "M96 56 Q119 -3 147 14 Q181 7 204 55Z"
      : "M132 51 C138 20 166 11 184 21 C200 2 227 -3 248 13 L260 60Z";
  return (
    skin(outline) +
    '<g transform="translate(410 683) scale(' +
    sx +
    " " +
    sy +
    ')">' +
    '<defs><clipPath id="' +
    id +
    '">' +
    path(opening, "black", "") +
    "</clipPath></defs>" +
    path(opening, "#141013", "") +
    '<g clip-path="url(#' +
    id +
    ')">' +
    path(
      enamel,
      "#fff7e6",
      'stroke="#0a0909" stroke-width="4.5" stroke-linejoin="round"',
    ) +
    (index === 4
      ? ""
      : path(tongue, "#cd604c", 'stroke="#0a0909" stroke-width="4"')) +
    "</g>" +
    path(opening, "none", rim.replace("9.5", 9 / Math.sqrt(sx * sy))) +
    "</g>"
  );
}

export { labels, sets, draw };
