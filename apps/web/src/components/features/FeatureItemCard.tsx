import { motion } from 'framer-motion';

interface IFeatureItemCard {
    title: string;
    body: string;
    index: number;
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
const FeatureItemCard = ({ title, body, index }: IFeatureItemCard) => (
    <motion.div
    // viewport={{ once: true }}
    // initial={{
    //     scale: 0.2
    // }}
    // whileInView={{
    //     scale: 1,
    //     transition: { duration: 0.2 * index }
    // }}
    >
        <div className='p-8 h-full min-h-[260px] rounded-2xl border border-white border-opacity-10 relative'>
            <div className='w-[60px] h-[60px] md:w-10 md:h-10 mx-auto bg-brand-primary bg-opacity-10 rounded-full flex items-center justify-center text-5xl text-red-500'>
                {index}
            </div>
            <p className='mt-6 text-center text-white/80 text-2xl font-semibold'>{title}</p>
            <p className='mt-2 text-white/70 font-sans text-center text-base font-medium leading-normal'>{body}</p>
        </div>
    </motion.div>
);

export default FeatureItemCard;
