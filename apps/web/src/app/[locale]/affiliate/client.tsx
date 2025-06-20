'use client';

import { Button, Card, Divider, Input, Pagination } from '@heroui/react';
import AnimatedNumber from '@web/src/components/ui/common/AnimatedNumber';
import { useRouter } from '@web/src/i18n/navigation';
import { useAuthStore } from '@web/src/stores/auth';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, Edit } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import NotFound from '../not-found';

type Period = '7D' | '1M' | '3M' | '1Y' | 'ALL';

const PERIODS: Period[] = ['7D', '1M', '3M', '1Y', 'ALL'];

// Sample data for different periods
const DATA_BY_PERIOD = {
  '7D': [
    { name: 'Mon', value: 400 },
    { name: 'Tue', value: 300 },
    { name: 'Wed', value: 600 },
    { name: 'Thu', value: 800 },
    { name: 'Fri', value: 500 },
    { name: 'Sat', value: 900 },
    { name: 'Sun', value: 750 },
  ],
  '1M': [
    { name: 'W1', value: 1200 },
    { name: 'W2', value: 1400 },
    { name: 'W3', value: 1100 },
    { name: 'W4', value: 1600 },
  ],
  '3M': [
    { name: 'Jan', value: 4000 },
    { name: 'Feb', value: 3000 },
    { name: 'Mar', value: 5000 },
  ],
  '1Y': [
    { name: 'Q1', value: 12000 },
    { name: 'Q2', value: 15000 },
    { name: 'Q3', value: 13000 },
    { name: 'Q4', value: 18000 },
  ],
  ALL: [
    { name: '2021', value: 45000 },
    { name: '2022', value: 52000 },
    { name: '2023', value: 61000 },
    { name: '2024', value: 58000 },
  ],
};

const IconWrapper = motion.div;

const iconVariants = {
  initial: { opacity: 0, scale: 0.5 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.5 },
};

// Add these variants near the top with your other animations
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring',
      duration: 0.5,
    },
  },
};

// Add these new variants
const pageVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15,
      delayChildren: 0.1,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      type: 'spring',
      duration: 0.6,
    },
  },
};

// Add this new variant for the chart container
const chartVariants = {
  hidden: {
    opacity: 0,
    height: 50,
  },
  show: {
    opacity: 1,
    height: 300, // Fixed height in pixels
    transition: {
      height: {
        type: 'spring',
        duration: 0.75,
        bounce: 0.2,
      },
      opacity: {
        duration: 0.5,
        delay: 0.2,
      },
    },
  },
};

export default function Client() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();

  const [selectedPeriod, setSelectedPeriod] = useState<Period>('7D');
  const [isCopied, setIsCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [referralCode, setReferralCode] = useState('');
  const [income, setIncome] = useState(0);
  const [totalTrades, setTotalTrades] = useState(0);
  const [totalProfit, setTotalProfit] = useState(0);

  useEffect(() => {
    setTotalTrades(2456);
    setTotalProfit(45678.9);
    setIncome(1234.56);
  }, []);

  const handlePeriodChange = (page: number) => {
    const newPeriod = PERIODS[page - 1];
    if (newPeriod) setSelectedPeriod(newPeriod);
  };

  const handleCopy = async () => {
    const fullUrl = `bloxswaps.com/r/${referralCode || 'your-custom-code'}`;
    await navigator.clipboard.writeText(fullUrl);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 1500);
  };

  const handleEdit = () => {
    setIsEditing(!isEditing);
  };

  const handleClaim = () => {
    setIncome(0);
  };

  if (!isAuthenticated || !user?.roles.includes('AFFILIATE')) {
    return <NotFound />;
  }

  return (
    <div className="w-full min-h-screen mx-auto px-2 sm:px-4 py-8 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#EA384D]/20 via-[#0F121C] to-[#0F121C] flex items-center justify-center -mt-16 pt-20">
      <motion.div
        animate="show"
        className="p-2 sm:p-4 flex flex-col gap-3 w-full max-w-5xl h-full"
        initial="hidden"
        variants={pageVariants}
      >
        <motion.div className="text-center mb-2" variants={itemVariants}>
          <h1 className="text-2xl font-bold text-white">Affiliate Program</h1>
          <p className="text-gray-400 text-sm mt-0.5">
            Earn rewards by sharing Bloxswaps with your network
          </p>
        </motion.div>

        <motion.div
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
          variants={containerVariants}
        >
          <motion.div variants={cardVariants}>
            <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
              <div className="flex flex-col">
                <p className="text-gray-400 text-xs font-medium">Total Trades</p>
                <AnimatedNumber
                  className="text-2xl font-bold text-white mt-1"
                  decimals={0}
                  duration={1.2}
                  prefix=""
                  value={totalTrades}
                />
              </div>
            </Card>
          </motion.div>

          <motion.div variants={cardVariants}>
            <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
              <div className="flex flex-col">
                <p className="text-gray-400 text-xs font-medium">Total Profit</p>
                <AnimatedNumber
                  className="text-2xl font-bold text-white mt-1"
                  decimals={2}
                  duration={1.2}
                  prefix={
                    <Image
                      alt="Coin"
                      className="h-5 w-5 text-[#EA384D] inline mr-1"
                      height={20}
                      src="/images/coin.png"
                      width={20}
                    />
                  }
                  value={totalProfit}
                />
              </div>
            </Card>
          </motion.div>

          <motion.div variants={cardVariants}>
            <Card className="p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
              <div className="flex flex-col">
                <p className="text-gray-400 text-xs font-medium">Available Income</p>
                <div className="flex items-center gap-2 mt-1">
                  <div className="w-[140px]">
                    <AnimatedNumber
                      className="text-2xl font-bold text-white flex items-center"
                      decimals={2}
                      duration={1.2}
                      prefix={
                        <Image
                          alt="Coin"
                          className="h-5 w-5 text-[#EA384D] inline mr-1"
                          src="/images/coin.png"
                        />
                      }
                      value={income}
                    />
                  </div>
                </div>
                <Button
                  className="h-6 w-24 absolute right-2 bottom-2 px-3 bg-[#EA384D] text-white text-xs font-medium shadow-lg hover:bg-[#EA384D]/80 disabled:opacity-50 disabled:cursor-not-allowed"
                  isDisabled={income <= 0}
                  radius="full"
                  size="sm"
                  onPress={handleClaim}
                >
                  Claim
                </Button>
              </div>
            </Card>
          </motion.div>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card className="flex-1 p-3 sm:p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <div className="flex flex-col">
              <motion.div
                className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-4 gap-3"
                variants={itemVariants}
              >
                <h2 className="text-lg font-medium text-white">Statistics</h2>
                <Pagination
                  aria-label="Statistics Period"
                  classNames={{
                    wrapper:
                      'gap-1 h-9 bg-black/20 backdrop-blur-sm rounded-xl px-2 py-1.5 w-full sm:w-auto',
                    item: `w-full sm:w-14 h-6 text-xs font-medium rounded-lg transition-all 
                      hover:bg-[#EA384D]/20 hover:text-white
                      data-[active=true]:bg-[#EA384D] data-[active=true]:text-white 
                      data-[active=true]:shadow-[0_0_12px_rgba(234,56,77,0.4)]
                      text-gray-400 flex items-center justify-center`,
                    cursor: 'hidden',
                  }}
                  initialPage={1}
                  renderItem={({ ref, key, value, className }) => {
                    // Skip rendering next/prev/dots buttons
                    if (typeof value !== 'number') return null;

                    const period = PERIODS[value - 1];
                    const isPeriodActive = selectedPeriod === period;

                    return (
                      <button
                        key={key}
                        ref={ref}
                        className={className}
                        data-active={isPeriodActive}
                        onClick={() => handlePeriodChange(value)}
                      >
                        {period}
                      </button>
                    );
                  }}
                  showControls={false}
                  total={PERIODS.length}
                  variant="light"
                  onChange={handlePeriodChange}
                />
              </motion.div>

              <motion.div
                animate="show"
                className="overflow-hidden h-[200px] sm:h-[300px]"
                initial="hidden"
                variants={chartVariants}
              >
                <ResponsiveContainer height="100%" width="100%">
                  <AreaChart data={DATA_BY_PERIOD[selectedPeriod]}>
                    <defs>
                      <linearGradient id="colorValue" x1="0" x2="0" y1="0" y2="1">
                        <stop offset="5%" stopColor="#EA384D" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#EA384D" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="name" stroke="#6B7280" tick={{ fill: '#6B7280' }} />
                    <YAxis stroke="#6B7280" tick={{ fill: '#6B7280' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#1F2937',
                        border: 'none',
                        borderRadius: '0.375rem',
                        color: '#F3F4F6',
                      }}
                    />
                    <Area
                      dataKey="value"
                      fill="url(#colorValue)"
                      fillOpacity={1}
                      stroke="#EA384D"
                      type="monotone"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </motion.div>
            </div>
          </Card>
        </motion.div>

        <motion.div variants={itemVariants}>
          <Card className="p-3 sm:p-5 bg-[#1F2937]/40 backdrop-blur-sm rounded-xl border-t border-white/5">
            <motion.div
              animate={{ opacity: 1 }}
              className="flex flex-col gap-3"
              initial={{ opacity: 0 }}
              transition={{ delay: 0.4 }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-medium text-white">Your Referral Link</h2>
                  <p className="text-gray-400 text-xs mt-0.5">Share this link to earn rewards</p>
                </div>
              </div>
              <div className="relative">
                <Input
                  classNames={{
                    base: 'bg-black/20',
                    mainWrapper: 'h-full',
                    inputWrapper: `h-12 bg-[#0F121C]/80 
                      border-1 border-white/5
                      hover:border-[#EA384D]/20 
                      group-data-[focused=true]:border-[#EA384D]/40
                      transition-colors
                      data-[disabled=true]:opacity-70
                      rounded-xl
                      shadow-xl
                      backdrop-blur-xl
                      `,
                    innerWrapper: 'focus:outline-none',
                    input: `text-xs sm:text-sm font-mono text-white/90 
                      placeholder:text-gray-500
                      group-data-[disabled=true]:text-white/50
                      outline-none
                      focus:outline-none
                      focus:ring-0
                      border-none`,
                  }}
                  endContent={
                    <div className="text-xs text-gray-500 pr-3 border-r border-white/5 flex items-center gap-1">
                      <span className="hidden sm:inline">{referralCode.length}/16</span>
                      <Divider className="mx-2 h-4 hidden sm:block" orientation="vertical" />
                      <motion.div
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center gap-1"
                        initial={{ opacity: 0, x: 10 }}
                        transition={{ delay: 0.5, duration: 0.3 }}
                      >
                        <Button
                          isIconOnly
                          className="w-7 h-7 bg-[#0F121C]/80 hover:bg-[#EA384D]/10 data-[pressed=true]:bg-[#EA384D]/20 transition-all"
                          radius="lg"
                          size="sm"
                          variant="flat"
                          onPress={handleCopy}
                        >
                          <AnimatePresence initial={false} mode="wait">
                            <IconWrapper
                              key={isCopied ? 'check' : 'copy'}
                              animate="animate"
                              exit="exit"
                              initial="initial"
                              transition={{ duration: 0.15, ease: 'easeOut' }}
                              variants={iconVariants}
                            >
                              {isCopied ? (
                                <div className="text-[#EA384D]">
                                  <Check className="h-4 w-4" />
                                </div>
                              ) : (
                                <div className="text-gray-400 group-hover:text-[#EA384D] transition-colors">
                                  <Copy className="h-4 w-4" />
                                </div>
                              )}
                            </IconWrapper>
                          </AnimatePresence>
                        </Button>
                        <Button
                          isIconOnly
                          className="w-7 h-7 bg-[#0F121C]/80 hover:bg-[#EA384D]/10 data-[pressed=true]:bg-[#EA384D]/20 transition-all"
                          radius="lg"
                          size="sm"
                          variant="flat"
                          onPress={handleEdit}
                        >
                          <AnimatePresence initial={false} mode="wait">
                            <IconWrapper
                              key={isEditing ? 'check' : 'edit'}
                              animate="animate"
                              exit="exit"
                              initial="initial"
                              transition={{ duration: 0.15, ease: 'easeOut' }}
                              variants={iconVariants}
                            >
                              {isEditing ? (
                                <div className="text-[#EA384D]">
                                  <Check className="h-4 w-4" />
                                </div>
                              ) : (
                                <div className="text-gray-400 group-hover:text-[#EA384D] transition-colors">
                                  <Edit className="h-4 w-4" />
                                </div>
                              )}
                            </IconWrapper>
                          </AnimatePresence>
                        </Button>
                      </motion.div>
                    </div>
                  }
                  maxLength={16}
                  pattern="[a-zA-Z0-9-]+"
                  placeholder="your-custom-code"
                  radius="lg"
                  spellCheck="false"
                  startContent={
                    <div className="flex-none pl-2 sm:pl-3 pr-2 text-gray-500 font-mono text-xs sm:text-sm border-r border-white/5 py-1.5">
                      bloxswaps.com/r/
                    </div>
                  }
                  value={referralCode}
                  variant="flat"
                  onChange={(e) => setReferralCode(e.target.value)}
                />
              </div>
              <motion.div
                animate={{ opacity: 1 }}
                className="flex flex-col sm:flex-row items-start sm:items-center gap-2 text-xs text-gray-500"
                initial={{ opacity: 0 }}
                transition={{ delay: 0.6 }}
              >
                <p>• Only letters, numbers, and hyphens allowed</p>
                <p>• Maximum 16 characters</p>
              </motion.div>
            </motion.div>
          </Card>
        </motion.div>
      </motion.div>
    </div>
  );
}
