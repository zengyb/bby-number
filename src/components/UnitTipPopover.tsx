import React, { useEffect, useRef, useState } from 'react';
import { HelpCircle } from 'lucide-react';
import { UNIT_COMMUNICATION_TIP } from '../data/kits';

interface UnitTipPopoverProps {
  /** Alignment of the floating bubble relative to the trigger icon */
  align?: 'left' | 'right' | 'center';
  /** Optional subtle label next to icon (omit for icon-only) */
  compact?: boolean;
  className?: string;
}

/**
 * Minimal icon-only tooltip trigger that reveals the parent-child unit substitution tip
 * on hover or click, keeping the workspace uncluttered.
 */
export const UnitTipPopover: React.FC<UnitTipPopoverProps> = ({
  align = 'left',
  compact = true,
  className = '',
}) => {
  const [pinned, setPinned] = useState(false);
  const [hovered, setHovered] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const isOpen = pinned || hovered;

  useEffect(() => {
    if (!pinned) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setPinned(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPinned(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKey);
    };
  }, [pinned]);

  const posClass =
    align === 'right'
      ? 'right-0'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-0';

  const arrowPosClass =
    align === 'right'
      ? 'right-2.5'
      : align === 'center'
      ? 'left-1/2 -translate-x-1/2'
      : 'left-2.5';

  const tipBody = UNIT_COMMUNICATION_TIP.replace(/^亲子沟通小贴士：/, '');

  return (
    <div
      ref={wrapRef}
      className={`relative inline-flex items-center ${className}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setPinned((prev) => !prev);
        }}
        aria-label="查看“单位”亲子沟通说明"
        aria-expanded={isOpen}
        title="“单位”亲子沟通说明"
        className={`inline-flex items-center justify-center rounded-full border transition-colors ${
          compact ? 'w-5 h-5' : 'px-2 py-0.5 gap-1 text-[11px] font-medium'
        } ${
          isOpen
            ? 'bg-[#FEF3EE] border-[#E85334]/45 text-[#E85334]'
            : 'bg-[#FAF8F5] border-[#E6DFD3] text-[#8A7968] hover:text-[#E85334] hover:border-[#E85334]/40'
        }`}
      >
        <HelpCircle className="w-3.5 h-3.5 shrink-0" />
        {!compact && <span>单位说明</span>}
      </button>

      {isOpen && (
        <div
          role="tooltip"
          className={`absolute top-full mt-2 z-50 w-64 sm:w-72 p-3 rounded-xl bg-[#2D2118] text-[#FAF6EE] text-[11px] leading-relaxed shadow-lg border border-[#4B3A2C] ${posClass}`}
        >
          <span
            className={`absolute -top-1.5 w-3 h-3 rotate-45 bg-[#2D2118] border-l border-t border-[#4B3A2C] ${arrowPosClass}`}
            aria-hidden="true"
          />
          <div className="font-bold text-[#F5C588] mb-1">亲子沟通小贴士</div>
          <p className="text-[#F5EFE6]/95">{tipBody}</p>
        </div>
      )}
    </div>
  );
};
