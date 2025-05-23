import { User } from '@bloxswaps/database';
import { Button, Card, Divider, Input } from '@heroui/react';
import { motion } from 'framer-motion';
import { User as UserIcon } from 'lucide-react';

// Animation variants
const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
    },
  },
};

interface FindUserProps {
  searchUsername: string;
  setSearchUsername: (username: string) => void;
  foundUser: User | null;
  isLoading: boolean;
  onFindUser: () => void;
  onViewTrades: () => void;
  onManageBalance: () => void;
}

export default function FindUser({
  searchUsername,
  setSearchUsername,
  foundUser,
  isLoading,
  onFindUser,
  onViewTrades,
  onManageBalance,
}: FindUserProps) {
  // Custom input styles
  const inputStyles = {
    base: 'w-full',
    label: 'text-white text-xs font-bold mb-1.5',
    inputWrapper: [
      'bg-[#060607]',
      'border-[#1A1A1D]/50 border-1',
      'data-[hover=true]:border-[#1A1A1D]/80',
      'group-data-[focus=true]:border-accent/70',
      'h-10',
      'rounded-md',
      'shadow-lg',
      'shadow-black/10',
    ],
    input: ['text-white', 'placeholder:text-gray-500/70', 'text-xs', 'border-none'],
    description: 'text-xs text-gray-400 mt-1.5',
    errorMessage: 'text-tiny text-danger mt-1',
  };

  return (
    <motion.div animate="show" className="space-y-6" initial="hidden" variants={containerVariants}>
      <Card className="bg-[#0A0A0B] p-5 border border-[#1A1A1D]/50">
        <div className="mb-5">
          <h3 className="text-white text-sm font-bold mb-1">Find User</h3>
          <p className="text-xs text-gray-400">Search for a user by their Roblox username</p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <Input
            classNames={inputStyles}
            color="default"
            label="Username"
            labelPlacement="outside"
            placeholder="Enter Roblox username to search for"
            value={searchUsername}
            onChange={(e) => setSearchUsername(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && onFindUser()}
          />
          <Button
            className="w-full sm:w-auto self-end bg-gradient-to-r from-[#EA384D] to-[#D31027] rounded-md justify-center items-center flex border-[#fa4257] border-1 shadow-lg hover:shadow-[#D31027] transition-all h-10"
            isLoading={isLoading}
            radius="sm"
            variant="shadow"
            onPress={onFindUser}
          >
            Find User
          </Button>
        </div>

        <Divider className="my-5 bg-[#1A1A1D]/50" />

        {foundUser ? (
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="p-5 bg-[#0F0F11] rounded-md border border-[#1A1A1D]/30"
            initial={{ opacity: 0, y: 20 }}
          >
            <div className="flex items-start sm:items-center justify-between mb-4 flex-col sm:flex-row">
              <h3 className="text-lg font-medium text-white mb-1 sm:mb-0">User Details</h3>
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <Button
                  className="bg-[#060607] border border-[#1A1A1D]/50 text-white w-1/2 sm:w-auto"
                  radius="sm"
                  size="sm"
                  variant="bordered"
                  onPress={onViewTrades}
                >
                  View Trades
                </Button>
                <Button
                  className="bg-gradient-to-r from-[#EA384D] to-[#D31027] w-1/2 sm:w-auto"
                  radius="sm"
                  size="sm"
                  variant="shadow"
                  onPress={onManageBalance}
                >
                  Manage Balance
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="space-y-4">
                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">Username</div>
                  <div className="text-white font-medium">{foundUser.robloxUsername}</div>
                </div>

                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">Display Name</div>
                  <div className="text-white font-medium">{foundUser.robloxDisplayName}</div>
                </div>

                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">Site Balance</div>
                  <div className="text-white font-medium text-accent/90">
                    {typeof foundUser.siteBalance === 'object' && 'toFixed' in foundUser.siteBalance
                      ? foundUser.siteBalance.toFixed(2)
                      : foundUser.siteBalance}
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">User ID</div>
                  <div className="text-white font-medium break-all">{foundUser.id}</div>
                </div>

                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">Roblox ID</div>
                  <div className="text-white font-medium">{foundUser.robloxUserId}</div>
                </div>

                <div className="bg-[#060607] rounded-md p-3">
                  <div className="text-xs text-gray-400 mb-1">Roles</div>
                  <div className="text-white font-medium">
                    {foundUser.roles && foundUser.roles.length > 0 ? (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {foundUser.roles.map((role, index) => (
                          <span
                            key={index}
                            className="text-xs bg-accent/20 text-accent px-2 py-0.5 rounded-full"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-gray-500">No special roles</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="text-center py-16 px-6 bg-[#060607] rounded-md border border-[#1A1A1D]/30">
            <UserIcon className="mx-auto text-gray-500 mb-3" size={32} />
            <p className="text-gray-400 mb-2">No user found</p>
            <p className="text-xs text-gray-500 mb-6" />
          </div>
        )}
      </Card>
    </motion.div>
  );
}
