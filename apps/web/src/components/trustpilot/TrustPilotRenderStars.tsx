import TrustPilotStar from "@web/src/components/icons/TrustPilotStar";

const TrustPilotRenderStars = ({ number }: { number: number }) => {
    const gradientPercent = +(number - Math.floor(number)).toFixed(1) * 100;
    return (
        <div className='flex items-center shrink-0 gap-1'>
            {Array.from({ length: Math.ceil(number) }).map((_, index) => (
                <div
                    className='size-6 shrink-0 grid place-items-center'
                    key={index}
                    style={{
                        background: `linear-gradient(
                            to right,
                            #42be75 0%,
                            #42bea8 ${index + 1 <= Math.floor(number) ? 100 : gradientPercent}%,
                            transparent ${index + 1 <= Math.floor(number) ? 100 : gradientPercent}%,
                            transparent 100%
                        )`,
                    }}
                >
                    <TrustPilotStar />
                </div>
            ))}
        </div>
    );
};

export default TrustPilotRenderStars;
