import React from "react"
import { Button } from "./button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./dialog"

type ConfirmationDialogProps = {
  isOpen: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmText?: string
  cancelText?: string
  variant?: "default" | "destructive"
}

export function ConfirmationDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "OK",
  cancelText = "Cancel",
  variant = "default"
}: ConfirmationDialogProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-white/60 backdrop-blur-md border-2 border-white/30 shadow-lg">
        <DialogHeader>
          <DialogTitle className="text-gray-800 font-semibold">{title}</DialogTitle>
          <DialogDescription className="text-gray-600 mt-2">
            {description}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter className="mt-4 flex justify-end gap-3">
          <Button
            variant="outline"
            onClick={onClose}
            className="backdrop-blur-sm bg-white/30 text-gray-700 hover:bg-white/40 border border-white/40"
          >
            {cancelText}
          </Button>
          <Button
            variant={variant}
            onClick={() => {
              onConfirm()
              onClose()
            }}
            className={
              variant === "destructive"
                ? "bg-gradient-to-r from-red-500/70 to-orange-500/70 hover:from-red-500/80 hover:to-orange-500/80 text-white font-medium backdrop-blur-md shadow-sm border border-white/30"
                : "bg-gradient-to-r from-blue-500/40 to-green-500/40 hover:from-blue-500/50 hover:to-green-500/50 text-white font-medium backdrop-blur-md shadow-sm border border-white/30"
            }
          >
            {confirmText}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
} 