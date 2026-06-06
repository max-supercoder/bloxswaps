"use client";

import { Button, Card, cn, Modal, Spinner } from "@heroui/react";
import { PackageIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useToggleInventoryRequests } from "@web/src/hooks/admin/useAdminMutations";
import {
  ADMIN_SETTINGS_QUERY_KEY,
  useAdminSettings,
} from "@web/src/hooks/admin/useAdminSettingsQuery";

export default function InventoryRequestsManagement() {
  const queryClient = useQueryClient();

  const { data: settingsData, isPending: isLoadingSettings } =
    useAdminSettings();

  const requestsEnabled = settingsData?.["inventory.requestsEnabled"] ?? true;
  const toggleRequests = useToggleInventoryRequests();

  const handleToggleConfirm = (close: () => void) => {
    toggleRequests.mutate(!requestsEnabled, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ADMIN_SETTINGS_QUERY_KEY });
        close();
      },
    });
  };

  return (
    <div className="space-y-6">
      <Card className="border border-border/50 bg-overlay p-5">
        <div className="mb-6 border-b border-border/50 pb-3">
          <h3 className="mb-1 text-base font-semibold text-white">
            Inventory Request Controls
          </h3>
          <p className="text-xs text-gray-400">
            Manage user-initiated inventory import requests
          </p>
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="rounded-md border border-border/30 bg-overlay p-5 transition-all hover:border-border/70 hover:shadow-[0_0_15px_rgba(10,10,11,0.5)]">
            <h4 className="mb-4 text-sm font-medium text-white">
              Inventory Request Status
            </h4>

            <div className="mb-5 flex items-center rounded-md bg-background p-4">
              {isLoadingSettings ? (
                <>
                  <Spinner color="current" size="sm" />
                  <span className="ml-3 text-sm text-gray-400">Loading...</span>
                </>
              ) : (
                <>
                  <div
                    className={cn(
                      "h-3 w-3 rounded-full",
                      requestsEnabled ? "bg-emerald-500" : "bg-red-500",
                    )}
                  />
                  <span className="ml-3 text-sm text-white">
                    Inventory requests are{" "}
                    {requestsEnabled ? "Enabled" : "Disabled"}
                  </span>
                </>
              )}
            </div>

            <Modal>
              <Modal.Trigger>
                <Button
                  className={cn(
                    "h-10 w-full rounded-[12px] px-4",
                    requestsEnabled
                      ? "bg-linear-to-r from-red-600 to-red-500"
                      : "bg-linear-to-r from-emerald-600 to-emerald-500",
                  )}
                  isDisabled={isLoadingSettings}
                  variant="primary"
                >
                  <PackageIcon size={16} />
                  {requestsEnabled
                    ? "Disable Inventory Requests"
                    : "Enable Inventory Requests"}
                </Button>
              </Modal.Trigger>
              <Modal.Backdrop className="bg-black/80" variant="opaque">
                <Modal.Container
                  className="w-full max-w-md"
                  placement="center"
                  size="md"
                >
                  <Modal.Dialog>
                    {({ close }) => (
                      <>
                        <Modal.CloseTrigger />
                        <Modal.Header className="flex-row items-center gap-3 pr-10">
                          <div className="rounded-[12px] bg-linear-to-r from-accent/20 to-[#D31027]/20 p-2">
                            <WarningCircleIcon
                              className="text-accent"
                              size={24}
                            />
                          </div>
                          <div className="min-w-0 flex-1">
                            <Modal.Heading className="text-lg font-bold text-white">
                              Confirm Inventory Request Change
                            </Modal.Heading>
                            <p className="text-sm font-normal text-gray-400">
                              You are about to{" "}
                              {requestsEnabled ? "disable" : "enable"} inventory
                              requests
                            </p>
                          </div>
                        </Modal.Header>
                        <Modal.Body>
                          <div className="space-y-3 rounded-[12px] border border-border/40 bg-background p-4 text-sm text-gray-300">
                            <p>
                              {requestsEnabled
                                ? "Disabling inventory requests will prevent all users from importing their Roblox inventory."
                                : "Enabling inventory requests will allow users to import their Roblox inventory."}
                            </p>
                            {requestsEnabled && (
                              <p className="rounded-[12px] border border-amber-500/20 bg-amber-500/10 p-3 text-amber-400">
                                Existing in-flight requests will continue to
                                process — only new requests are blocked.
                              </p>
                            )}
                            <p className="text-xs text-gray-500">
                              This change takes effect immediately.
                            </p>
                          </div>
                        </Modal.Body>
                        <Modal.Footer className="justify-end gap-2">
                          <Button
                            className="h-10 rounded-[12px] bg-transparent px-4 text-gray-300"
                            isDisabled={toggleRequests.isPending}
                            variant="ghost"
                            onPress={close}
                          >
                            Cancel
                          </Button>
                          <Button
                            className={cn(
                              "h-10 rounded-[12px] px-4 text-white",
                              requestsEnabled
                                ? "bg-linear-to-r from-red-600 to-red-500"
                                : "bg-linear-to-r from-emerald-600 to-emerald-500",
                            )}
                            isPending={toggleRequests.isPending}
                            onPress={() => handleToggleConfirm(close)}
                          >
                            {requestsEnabled ? "Disable" : "Enable"} Inventory
                            Requests
                          </Button>
                        </Modal.Footer>
                      </>
                    )}
                  </Modal.Dialog>
                </Modal.Container>
              </Modal.Backdrop>
            </Modal>
          </div>
        </div>
      </Card>
    </div>
  );
}
