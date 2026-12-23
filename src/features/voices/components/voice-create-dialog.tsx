"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";

import { useIsMobile } from "@/hooks/use-mobile";
import { VoiceCreateForm } from "./voice-create-form";
import { Button } from "@/components/ui/button";

interface VoiceCreateDialogProps {
  children?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

export function VoiceCreateDialog({
  children,
  open,
  onOpenChange,
}: VoiceCreateDialogProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Drawer
        open={open}
        onOpenChange={onOpenChange}
      >
        {children && (
          <DrawerTrigger asChild>
            {children}
          </DrawerTrigger>
        )}

        <DrawerContent className="w-full min-w-0 overflow-hidden">
          <DrawerHeader className="min-w-0">
            <DrawerTitle>Create custom voice</DrawerTitle>

            <DrawerDescription className="break-words">
              Upload or record an audio sample to add a new voice to your
              library.
            </DrawerDescription>
          </DrawerHeader>

          <VoiceCreateForm
            scrollable
            footer={(submit) => (
              <DrawerFooter className="shrink-0">
                {submit}

                <DrawerClose asChild>
                  <Button
                    type="button"
                    variant="outline"
                  >
                    Cancel
                  </Button>
                </DrawerClose>
              </DrawerFooter>
            )}
          />
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
    >
      {children && (
        <DialogTrigger asChild>
          {children}
        </DialogTrigger>
      )}

      <DialogContent className="w-[calc(100%-2rem)] max-w-lg overflow-hidden">
        <DialogHeader className="min-w-0 text-left">
          <DialogTitle>Create custom voice</DialogTitle>

          <DialogDescription className="break-words">
            Upload or record an audio sample to add a new voice to your
            library.
          </DialogDescription>
        </DialogHeader>

        <VoiceCreateForm />
      </DialogContent>
    </Dialog>
  );
}