import { Button } from '@nextui-org/react';
import { Item } from '@web/src/app/(translated)/[locale]/trade/client';
import { TrashIcon } from 'lucide-react';

interface ItemActionsProps {
    item: Item;
    isRight: boolean;
    onIncrease: () => void;
    onDecrease: () => void;
    onRemove: () => void;
}

export default function ItemActions({ 
    item, 
    isRight, 
    onIncrease, 
    onDecrease, 
    onRemove 
}: ItemActionsProps) {
    return (
        <div className='absolute bottom-0 right-2 z-1'>
            <div className='flex flex-col max-w-[28px] w-full items-center justify-center gap-1'>
                <div className='w-full rounded-md border-1 shadow-input flex flex-col items-center justify-center bg-[#191D29] border-grey'>
                    <Button
                        className='w-fit h-fit px-0 min-w-full'
                        onClick={onIncrease}
                    >
                        <p>+</p>
                    </Button>
                    <p className='text-white text-[10px] font-semibold font-rubik'>
                        {item.quantity}
                    </p>
                    <Button
                        className='w-fit h-fit px-0 min-w-full'
                        onClick={onDecrease}
                    >
                        <p>-</p>
                    </Button>
                </div>
                <Button
                    className='bg-[#EA384D] p-1.5 rounded-none rounded-tr-md rounded-tl-md w-[28px] h-fit min-w-full'
                    onClick={onRemove}
                >
                    <TrashIcon className='w-[10px] object-contain h-[11px]' />
                </Button>
            </div>
        </div>
    );
} 