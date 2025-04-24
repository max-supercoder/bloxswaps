import { IoMdCart } from 'react-icons/io';
import { MdCancelScheduleSend, MdLogin } from 'react-icons/md';

interface MobileTradeBottomNavProps {
  itemCount: number;
  onViewTrade: () => void;
  onJoinTrade: () => void;
  onCancelTrade: () => void;
  isCancelLoading: boolean;
}

const MobileTradeBottomNav = ({
  itemCount,
  onViewTrade,
  onJoinTrade,
  onCancelTrade,
  isCancelLoading,
}: MobileTradeBottomNavProps) => {
  return (
    <div className="fixed bottom-0 left-0 right-0 border-t border-[#EA384D]/20 bg-gradient-to-b from-[#0C0E15] to-[#06080D] text-white py-3 px-4 flex justify-around items-center z-50 shadow-[0_-4px_20px_rgba(234,56,77,0.15)]">
      <button
        className="relative flex flex-col items-center gap-1.5 text-sm font-medium w-[30%] xs:w-[33%] max-w-[120px] px-3 py-2 rounded-xl bg-[#1A1D26]/80 hover:bg-[#1A1D26] active:bg-[#1A1D26]/90 transition-all duration-200 backdrop-blur-sm"
        onClick={onViewTrade}
      >
        <span className="absolute -top-1 -right-1 w-5 h-5 flex justify-center items-center bg-[#fa4257] text-white text-xs rounded-full">
          {itemCount}
        </span>
        <IoMdCart className="text-[#EA384D]" size={22} />
        <span className="text-white/90 font-medium truncate">View Trade</span>
      </button>
      <button
        className="flex flex-col items-center gap-1.5 text-sm font-medium w-[30%] xs:w-[33%] max-w-[120px] px-3 py-2 rounded-xl bg-[#1A1D26]/80 hover:bg-[#1A1D26] active:bg-[#1A1D26]/90 transition-all duration-200 backdrop-blur-sm"
        onClick={onJoinTrade}
      >
        <MdLogin className="text-[#EA384D]" size={22} />
        <span className="text-white/90 font-medium truncate">Join Trade</span>
      </button>
      <button
        className="flex flex-col items-center gap-1.5 text-sm font-medium w-[30%] xs:w-[33%] max-w-[120px] px-3 py-2 rounded-xl bg-[#1A1D26]/80 hover:bg-[#1A1D26] active:bg-[#1A1D26]/90 transition-all duration-200 backdrop-blur-sm disabled:opacity-50 disabled:hover:bg-transparent"
        disabled={isCancelLoading}
        onClick={onCancelTrade}
      >
        <MdCancelScheduleSend className="text-[#EA384D]" size={22} />
        <span className="text-white/90 font-medium truncate">
          {isCancelLoading ? 'Cancelling...' : 'Cancel Trade'}
        </span>
      </button>
    </div>
  );
};

export default MobileTradeBottomNav;
