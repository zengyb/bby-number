import React from 'react';

export interface MeasureIllustrationProps {
  objectName: string;
  startX: number;
  barW: number;
  isColor: boolean;
  inkMain: string;
  inkAccent: string;
  inkGreen: string;
  inkMuted: string;
  strokeBox: string;
  fillSoft: string;
}

/**
 * Renders a recognizable, exact-width (from x = startX to x = startX + barW)
 * vector illustration of the measured object inside y = 11..37mm coordinate space.
 * Shared by both 1:1 print mats and interactive measurement stages.
 */
export const MeasuredObjectIllustration: React.FC<MeasureIllustrationProps> = ({
  objectName,
  startX,
  barW,
  isColor,
  inkMain,
  inkAccent,
  inkGreen,
  inkMuted,
  strokeBox,
  fillSoft,
}) => {
  const endX = startX + barW;

  // 1. Bridge / Rainbow Bridge (小桥 / 大桥 / 彩虹)
  if (objectName.includes('桥')) {
    const isRainbow = objectName.includes('彩虹');
    const archCount = barW >= 140 ? 3 : barW >= 95 ? 2 : 1;
    const deckY = isRainbow ? 24.5 : 22;
    const baseY = 36.2;
    const pierW = 6.5;
    const innerStart = startX + pierW;
    const innerSpan = barW - pierW * 2;
    const archStep = innerSpan / archCount;
    const railTopY = deckY - 4.2;
    const postCount = Math.max(4, Math.round(barW / 12));

    const deckFill = isColor ? '#E8C99B' : '#EAE8E4';
    const pierFill = isColor ? '#D9B684' : '#DDDAD4';
    const waterStroke = isColor ? '#6BA3BE' : '#888888';

    return (
      <g>
        {isRainbow && (
          <g fill="none">
            <path
              d={`M ${startX + 4} ${deckY} Q ${startX + barW / 2} 6 ${endX - 4} ${deckY}`}
              stroke={isColor ? '#E85334' : '#3A3A3A'}
              strokeWidth="2.1"
              strokeOpacity={isColor ? 0.85 : 0.7}
            />
            <path
              d={`M ${startX + 9} ${deckY} Q ${startX + barW / 2} 9.2 ${endX - 9} ${deckY}`}
              stroke={isColor ? '#F2A93B' : '#777777'}
              strokeWidth="2.0"
              strokeOpacity={isColor ? 0.85 : 0.6}
            />
            <path
              d={`M ${startX + 14} ${deckY} Q ${startX + barW / 2} 12.4 ${endX - 14} ${deckY}`}
              stroke={isColor ? '#4BA37B' : '#AAAAAA'}
              strokeWidth="1.9"
              strokeOpacity={isColor ? 0.85 : 0.6}
            />
          </g>
        )}

        <line
          x1={startX + 0.6}
          y1={railTopY}
          x2={endX - 0.6}
          y2={railTopY}
          stroke={inkMain}
          strokeWidth="1.0"
          strokeLinecap="round"
        />
        <line
          x1={startX + 0.6}
          y1={railTopY + 2.1}
          x2={endX - 0.6}
          y2={railTopY + 2.1}
          stroke={strokeBox}
          strokeWidth="0.55"
        />
        {Array.from({ length: postCount + 1 }).map((_, i) => {
          const px = startX + 0.6 + ((barW - 1.2) * i) / postCount;
          return (
            <line
              key={`post-${i}`}
              x1={px}
              y1={railTopY}
              x2={px}
              y2={deckY}
              stroke={inkMain}
              strokeWidth={i === 0 || i === postCount ? '1.1' : '0.65'}
            />
          );
        })}

        <rect
          x={startX}
          y={deckY}
          width={barW}
          height="3.4"
          rx="0.6"
          fill={deckFill}
          stroke={inkMain}
          strokeWidth="0.85"
        />

        <path
          d={(() => {
            let d = `M ${startX} ${deckY + 3.4} L ${endX} ${deckY + 3.4} L ${endX} ${baseY} L ${endX - pierW} ${baseY} `;
            for (let i = archCount - 1; i >= 0; i--) {
              const ax1 = innerStart + i * archStep;
              const ax2 = ax1 + archStep;
              const mid = (ax1 + ax2) / 2;
              const archTop = deckY + 4.8;
              d += `L ${ax2 - 1.8} ${baseY} Q ${mid} ${archTop} ${ax1 + 1.8} ${baseY} L ${ax1} ${baseY} `;
            }
            d += `L ${startX} ${baseY} Z`;
            return d;
          })()}
          fill={pierFill}
          stroke={inkMain}
          strokeWidth="0.8"
          strokeLinejoin="round"
        />

        {Array.from({ length: archCount }).map((_, i) => {
          const cx = innerStart + i * archStep + archStep / 2;
          const rw = Math.min(14, archStep * 0.42);
          return (
            <path
              key={`wave-${i}`}
              d={`M ${cx - rw} ${baseY - 0.8} Q ${cx - rw / 2} ${baseY - 2.3} ${cx} ${baseY - 0.8} Q ${cx + rw / 2} ${baseY + 0.7} ${cx + rw} ${baseY - 0.8}`}
              fill="none"
              stroke={waterStroke}
              strokeWidth="0.7"
              strokeLinecap="round"
            />
          );
        })}
      </g>
    );
  }

  // 2. Toy Car (小汽车 / 汽车)
  if (objectName.includes('汽车') || (objectName.includes('车') && !objectName.includes('火车'))) {
    const bodyTop = 21.5;
    const bodyBottom = 32;
    const roofTop = 13;
    const wheelR = 4.6;
    const wheelY = 32.2;
    const wheel1X = startX + barW * 0.22;
    const wheel2X = startX + barW * 0.78;
    const carFill = isColor ? '#F5A487' : '#EAE8E4';
    const cabFill = isColor ? '#FCE6DC' : '#F4F3F0';
    const wheelFill = isColor ? '#3B3028' : '#2A2A2A';

    return (
      <g>
        <path
          d={`M ${startX + barW * 0.16} ${bodyTop} L ${startX + barW * 0.28} ${roofTop} L ${startX + barW * 0.64} ${roofTop} L ${startX + barW * 0.78} ${bodyTop} Z`}
          fill={cabFill}
          stroke={inkMain}
          strokeWidth="0.85"
          strokeLinejoin="round"
        />
        <path
          d={`M ${startX + barW * 0.21} ${bodyTop - 1.1} L ${startX + barW * 0.3} ${roofTop + 1.5} L ${startX + barW * 0.46} ${roofTop + 1.5} L ${startX + barW * 0.46} ${bodyTop - 1.1} Z`}
          fill="#FFFFFF"
          stroke={inkMain}
          strokeWidth="0.6"
        />
        <path
          d={`M ${startX + barW * 0.49} ${bodyTop - 1.1} L ${startX + barW * 0.49} ${roofTop + 1.5} L ${startX + barW * 0.62} ${roofTop + 1.5} L ${startX + barW * 0.72} ${bodyTop - 1.1} Z`}
          fill="#FFFFFF"
          stroke={inkMain}
          strokeWidth="0.6"
        />

        <path
          d={`M ${startX + 1.5} ${bodyTop} L ${endX - 2.5} ${bodyTop} Q ${endX} ${bodyTop} ${endX} ${bodyTop + 3.2} L ${endX} ${bodyBottom - 1.5} Q ${endX} ${bodyBottom} ${endX - 1.8} ${bodyBottom} L ${startX + 1.8} ${bodyBottom} Q ${startX} ${bodyBottom} ${startX} ${bodyBottom - 1.8} L ${startX} ${bodyTop + 2} Q ${startX} ${bodyTop} ${startX + 1.5} ${bodyTop} Z`}
          fill={carFill}
          stroke={inkMain}
          strokeWidth="0.9"
        />

        <rect
          x={startX + 0.6}
          y={bodyTop + 2.4}
          width="2.4"
          height="3.8"
          rx="0.6"
          fill={isColor ? '#D14225' : '#666666'}
        />
        <rect
          x={endX - 3.2}
          y={bodyTop + 2.4}
          width="2.6"
          height="3.8"
          rx="0.8"
          fill={isColor ? '#FFE07D' : '#FFFFFF'}
          stroke={inkMain}
          strokeWidth="0.5"
        />

        <line
          x1={startX + barW * 0.48}
          y1={bodyTop + 0.5}
          x2={startX + barW * 0.48}
          y2={bodyBottom - 0.8}
          stroke={inkMain}
          strokeWidth="0.5"
          strokeOpacity="0.6"
        />
        <line
          x1={startX + barW * 0.52}
          y1={bodyTop + 3.5}
          x2={startX + barW * 0.57}
          y2={bodyTop + 3.5}
          stroke={inkMain}
          strokeWidth="0.9"
          strokeLinecap="round"
        />

        {[wheel1X, wheel2X].map((wx, idx) => (
          <g key={`wheel-${idx}`}>
            <circle cx={wx} cy={wheelY} r={wheelR} fill={wheelFill} stroke={inkMain} strokeWidth="0.7" />
            <circle cx={wx} cy={wheelY} r={wheelR * 0.46} fill="#FFFFFF" stroke={inkMain} strokeWidth="0.5" />
          </g>
        ))}
      </g>
    );
  }

  // 3. Pencil (彩色铅笔 / 小铅笔)
  if (objectName.includes('铅笔') || objectName.includes('笔')) {
    const cy = 24.5;
    const halfH = 6.2;
    const topY = cy - halfH;
    const botY = cy + halfH;
    const eraserW = Math.min(9.5, barW * 0.13);
    const ferruleW = Math.min(5.5, barW * 0.08);
    const coneW = Math.min(16, barW * 0.22);
    const tipLeadW = coneW * 0.34;

    const ferruleX = startX + eraserW;
    const barrelX = ferruleX + ferruleW;
    const coneStartX = endX - coneW;
    const leadStartX = endX - tipLeadW;
    const leadHalfH = halfH * (tipLeadW / coneW);

    return (
      <g>
        <path
          d={`M ${startX + 2.5} ${topY} L ${ferruleX} ${topY} L ${ferruleX} ${botY} L ${startX + 2.5} ${botY} Q ${startX} ${botY} ${startX} ${botY - 2.5} L ${startX} ${topY + 2.5} Q ${startX} ${topY} ${startX + 2.5} ${topY} Z`}
          fill={isColor ? '#F5B5AC' : '#E5E5E5'}
          stroke={inkMain}
          strokeWidth="0.85"
        />
        <rect
          x={ferruleX}
          y={topY}
          width={ferruleW}
          height={halfH * 2}
          fill={isColor ? '#D9DDE0' : '#D4D4D4'}
          stroke={inkMain}
          strokeWidth="0.8"
        />
        <line
          x1={ferruleX + ferruleW * 0.35}
          y1={topY + 0.6}
          x2={ferruleX + ferruleW * 0.35}
          y2={botY - 0.6}
          stroke={inkMuted}
          strokeWidth="0.5"
        />
        <line
          x1={ferruleX + ferruleW * 0.68}
          y1={topY + 0.6}
          x2={ferruleX + ferruleW * 0.68}
          y2={botY - 0.6}
          stroke={inkMuted}
          strokeWidth="0.5"
        />
        <rect
          x={barrelX}
          y={topY}
          width={coneStartX - barrelX}
          height={halfH * 2}
          fill={isColor ? '#F6D478' : '#F4F3F0'}
          stroke={inkMain}
          strokeWidth="0.85"
        />
        <line
          x1={barrelX}
          y1={cy - 2.1}
          x2={coneStartX}
          y2={cy - 2.1}
          stroke={isColor ? '#D4A53C' : '#999999'}
          strokeWidth="0.55"
        />
        <line
          x1={barrelX}
          y1={cy + 2.1}
          x2={coneStartX}
          y2={cy + 2.1}
          stroke={isColor ? '#D4A53C' : '#999999'}
          strokeWidth="0.55"
        />
        <polygon
          points={`${coneStartX},${topY} ${endX},${cy} ${coneStartX},${botY}`}
          fill={isColor ? '#F4DEC1' : '#FAF9F6'}
          stroke={inkMain}
          strokeWidth="0.85"
          strokeLinejoin="round"
        />
        <polygon
          points={`${leadStartX},${cy - leadHalfH} ${endX},${cy} ${leadStartX},${cy + leadHalfH}`}
          fill={isColor ? '#3B3028' : '#181410'}
          stroke={inkMain}
          strokeWidth="0.5"
          strokeLinejoin="round"
        />
      </g>
    );
  }

  // 4. Train (小火车)
  if (objectName.includes('火车')) {
    const gap = 3.2;
    const carCount = barW >= 140 ? 2 : 1;
    const locoW = Math.min(46, Math.max(32, barW * 0.34));
    const cowW = 5.5;
    const carsTotalW = barW - locoW - gap;
    const singleCarW = (carsTotalW - gap * (carCount - 1)) / carCount;
    const locoX = startX + carsTotalW + gap;
    const railY = 36.2;
    const wheelR = 3.1;
    const wheelY = railY - wheelR;

    const locoFill = isColor ? '#E87354' : '#DDDAD4';
    const carFill = isColor ? '#7BB69B' : '#EAE8E4';
    const cabFill = isColor ? '#F2B866' : '#F3F2EF';

    return (
      <g>
        <line x1={startX} y1={railY} x2={endX} y2={railY} stroke={strokeBox} strokeWidth="0.8" />
        {Array.from({ length: carCount }).map((_, idx) => {
          const cx = startX + idx * (singleCarW + gap);
          const winCount = Math.max(2, Math.floor((singleCarW - 6) / 11));
          const winStep = (singleCarW - 6) / winCount;
          return (
            <g key={`car-${idx}`}>
              <rect
                x={cx}
                y="18.5"
                width={singleCarW}
                height="14.2"
                rx="1.8"
                fill={carFill}
                stroke={inkMain}
                strokeWidth="0.85"
              />
              <rect
                x={cx - 0.4}
                y="16.8"
                width={singleCarW + 0.8}
                height="2.2"
                rx="0.8"
                fill={cabFill}
                stroke={inkMain}
                strokeWidth="0.65"
              />
              {Array.from({ length: winCount }).map((__, wi) => (
                <rect
                  key={`cw-${wi}`}
                  x={cx + 3.5 + wi * winStep}
                  y="21"
                  width={Math.max(4.5, winStep - 3.2)}
                  height="5.8"
                  rx="1"
                  fill="#FFFFFF"
                  stroke={inkMain}
                  strokeWidth="0.55"
                />
              ))}
              <line
                x1={cx + singleCarW}
                y1="29.5"
                x2={cx + singleCarW + gap}
                y2="29.5"
                stroke={inkMain}
                strokeWidth="1.2"
              />
              <circle cx={cx + singleCarW * 0.24} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
              <circle cx={cx + singleCarW * 0.24} cy={wheelY} r={1.2} fill="#FFFFFF" />
              <circle cx={cx + singleCarW * 0.76} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
              <circle cx={cx + singleCarW * 0.76} cy={wheelY} r={1.2} fill="#FFFFFF" />
            </g>
          );
        })}

        <g>
          <circle cx={endX - cowW - 7} cy="12.2" r="2.2" fill="#FFFFFF" stroke={inkMuted} strokeWidth="0.5" />
          <circle cx={endX - cowW - 11} cy="11.2" r="1.6" fill="#FFFFFF" stroke={inkMuted} strokeWidth="0.45" />
          <rect x={endX - cowW - 8.5} y="14.5" width="4.5" height="6.5" rx="0.6" fill={inkMain} />
          <rect x={locoX} y="15.5" width={locoW * 0.42} height="17.2" rx="1.4" fill={cabFill} stroke={inkMain} strokeWidth="0.85" />
          <rect x={locoX + 2.5} y="18" width={locoW * 0.42 - 5} height="6.2" rx="0.9" fill="#FFFFFF" stroke={inkMain} strokeWidth="0.55" />
          <rect
            x={locoX + locoW * 0.42}
            y="20.2"
            width={locoW * 0.58 - cowW}
            height="12.5"
            rx="1.2"
            fill={locoFill}
            stroke={inkMain}
            strokeWidth="0.85"
          />
          <polygon
            points={`${endX - cowW},26.8 ${endX},32.7 ${endX - cowW},32.7`}
            fill={isColor ? '#4D3B2E' : '#444444'}
            stroke={inkMain}
            strokeWidth="0.7"
            strokeLinejoin="round"
          />
          <circle cx={locoX + locoW * 0.22} cy={wheelY - 0.3} r={wheelR + 0.4} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
          <circle cx={locoX + locoW * 0.22} cy={wheelY - 0.3} r={1.4} fill="#FFFFFF" />
          <circle cx={locoX + locoW * 0.55} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
          <circle cx={locoX + locoW * 0.55} cy={wheelY} r={1.2} fill="#FFFFFF" />
          <circle cx={endX - cowW - 4.2} cy={wheelY} r={wheelR} fill="#3B3028" stroke={inkMain} strokeWidth="0.6" />
          <circle cx={endX - cowW - 4.2} cy={wheelY} r={1.2} fill="#FFFFFF" />
        </g>
      </g>
    );
  }

  // 5. Running Track / Path (运动跑道 / 小路)
  if (objectName.includes('跑道') || objectName.includes('小路')) {
    const trackY = 18.5;
    const trackH = 17.5;
    const trackFill = isColor ? '#E88A6B' : '#EAE8E4';
    const checkerSize = 2.2;
    const checkerRows = Math.floor(trackH / checkerSize);

    return (
      <g>
        <line x1={startX + 0.5} y1="11.5" x2={startX + 0.5} y2={trackY} stroke={inkMain} strokeWidth="0.85" />
        <polygon
          points={`${startX + 0.5},11.5 ${startX + 8.5},13.8 ${startX + 0.5},16.2`}
          fill={inkGreen}
          stroke={inkMain}
          strokeWidth="0.45"
        />

        <line x1={endX - 0.5} y1="11.5" x2={endX - 0.5} y2={trackY} stroke={inkMain} strokeWidth="0.85" />
        <polygon
          points={`${endX - 0.5},11.5 ${endX - 8.5},13.8 ${endX - 0.5},16.2`}
          fill={inkAccent}
          stroke={inkMain}
          strokeWidth="0.45"
        />

        <rect
          x={startX}
          y={trackY}
          width={barW}
          height={trackH}
          rx="1.2"
          fill={trackFill}
          stroke={inkMain}
          strokeWidth="0.85"
        />

        <line
          x1={startX + 4}
          y1={trackY + trackH / 3}
          x2={endX - 5}
          y2={trackY + trackH / 3}
          stroke="#FFFFFF"
          strokeWidth="0.7"
          strokeDasharray="3.5 2.5"
        />
        <line
          x1={startX + 4}
          y1={trackY + (trackH * 2) / 3}
          x2={endX - 5}
          y2={trackY + (trackH * 2) / 3}
          stroke="#FFFFFF"
          strokeWidth="0.7"
          strokeDasharray="3.5 2.5"
        />

        {['1', '2', '3'].map((num, idx) => (
          <text
            key={num}
            x={startX + 4.2}
            y={trackY + trackH / 6 + idx * (trackH / 3) + 1.4}
            fontSize="3.4"
            fontWeight="700"
            fill={isColor ? '#FFFFFF' : inkMain}
            fontFamily="monospace"
          >
            {num}
          </text>
        ))}

        {[0.32, 0.52, 0.72].map((ratio, idx) => {
          const cx = startX + barW * ratio;
          const cy = trackY + trackH / 2;
          return (
            <path
              key={`chev-${idx}`}
              d={`M ${cx - 2} ${cy - 2.2} L ${cx + 1.5} ${cy} L ${cx - 2} ${cy + 2.2}`}
              fill="none"
              stroke={isColor ? '#FFFFFF' : inkMuted}
              strokeWidth="0.7"
              strokeOpacity="0.85"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}

        {Array.from({ length: checkerRows }).map((_, r) =>
          [0, 1].map((c) => (
            <rect
              key={`chk-${r}-${c}`}
              x={endX - checkerSize * 2 + c * checkerSize}
              y={trackY + 0.5 + r * checkerSize}
              width={checkerSize}
              height={checkerSize}
              fill={(r + c) % 2 === 0 ? '#1A1410' : '#FFFFFF'}
            />
          )),
        )}
      </g>
    );
  }

  // 6. Generic Fallback: Crafted wooden beam with end caps spanning exact startX..endX
  return (
    <g>
      <rect
        x={startX}
        y="15"
        width={barW}
        height="20"
        rx="2.5"
        fill={fillSoft}
        stroke={inkMain}
        strokeWidth="0.9"
      />
      <rect x={startX} y="15" width="3.5" height="20" rx="1" fill={isColor ? '#E8C99B' : '#DCDAD4'} stroke={inkMain} strokeWidth="0.7" />
      <rect x={endX - 3.5} y="15" width="3.5" height="20" rx="1" fill={isColor ? '#E8C99B' : '#DCDAD4'} stroke={inkMain} strokeWidth="0.7" />
      <text
        x={startX + barW / 2}
        y="26.8"
        textAnchor="middle"
        fontSize="4.8"
        fontWeight="800"
        fill={inkMain}
      >
        {objectName}
      </text>
    </g>
  );
};

interface MeasuredObjectStageGraphicProps {
  objectName: string;
  targetLengthU: number;
  widthPx: number;
}

/**
 * Standalone interactive-stage wrapper around MeasuredObjectIllustration.
 * Maps exact physical bar width `targetLengthU * 30` coordinate units to exact `widthPx` pixels
 * with zero left/right overflow so measuring blocks align to the exact pixel.
 */
export const MeasuredObjectStageGraphic: React.FC<MeasuredObjectStageGraphicProps> = ({
  objectName,
  targetLengthU,
  widthPx,
}) => {
  const barW = Math.max(2, targetLengthU) * 30;
  // Illustration vertical span is y = 6..38 -> 32 units tall
  const vbY = 6;
  const vbH = 32;
  const heightPx = Math.max(58, Math.min(82, Math.round((widthPx / barW) * vbH * 1.15)));

  return (
    <svg
      width={widthPx}
      height={heightPx}
      viewBox={`0 ${vbY} ${barW} ${vbH}`}
      preserveAspectRatio="none"
      className="block shrink-0 overflow-visible"
      role="img"
      aria-label={objectName}
    >
      <MeasuredObjectIllustration
        objectName={objectName}
        startX={0}
        barW={barW}
        isColor={true}
        inkMain="#2D2118"
        inkAccent="#E85334"
        inkGreen="#2F6B55"
        inkMuted="#8A7968"
        strokeBox="#C9B398"
        fillSoft="#FAF6EE"
      />
    </svg>
  );
};
