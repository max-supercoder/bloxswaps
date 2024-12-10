/* eslint-disable @typescript-eslint/no-explicit-any */
export const SanityTableRow = ({ row }: { row: { cells: string[] } }) => (
    <tr>
        {row.cells.map((cell: string, key: number) => (
            <td
                className='border border-slate-700 px-[8px] text-sm text-[#a9aaad]'
                key={key}
            >
                {cell}
            </td>
        ))}
    </tr>
);

export const SanityTable = (props: any) => {
    const t = props.node.table;
    return (
        <table className='table-fixed w-full border-collapse border border-slate-500 my-2 over:border-spacing-2'>
            {t?.rows.map((row: any, key: number) => (
                <SanityTableRow row={row} key={key} />
            ))}
        </table>
    );
};
