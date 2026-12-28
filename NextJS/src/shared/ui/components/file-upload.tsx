"use client";

import { Input } from "@/shared/ui/components/input";
import { useCallback, useId, useState } from "react";
import { Upload, X, FileText } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  accept?: string;
  label: string;
  value?: File | null;
  onChange: (file: File | null) => void;
  className?: string;
  formatos?: string;
}

export function FileUpload({
  accept = "image/jpeg,image/png,application/pdf",
  label,
  value,
  onChange,
  className,
  formatos = "PDF, JPG o PNG",
}: FileUploadProps) {
  const [dragOver, setDragOver] = useState(false);

  const handleFile = useCallback(
    (file: File | null) => {
      onChange(file);
    },
    [onChange],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files?.[0] ?? null;
      if (file) handleFile(file);
    },
    [handleFile],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
  }, []);

  const inputId = useId();

  if (value) {
    return (
      <div className={cn("flex items-center gap-3 rounded-md border border-success/40 bg-success-soft p-3", className)}>
        <FileText className="size-8 text-success shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-foreground truncate">{value.name}</p>
          <p className="text-xs text-muted-foreground">{(value.size / 1024).toFixed(1)} KB</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 cursor-pointer text-destructive hover:text-destructive/80"
          onClick={() => handleFile(null)}
        >
          <X className="size-4" />
        </Button>
      </div>
    );
  }

  return (
    <div className={cn(className)}>
      <label className="text-sm font-medium mb-1 block">{label}</label>
      <div
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        className={cn(
          "flex flex-col items-center justify-center gap-2 rounded-md border-2 border-dashed p-6 transition-colors cursor-pointer",
          dragOver ? "border-primary bg-primary/10" : "border-border bg-muted/40 hover:border-border-control hover:bg-muted/70",
        )}
        onClick={() => document.getElementById(inputId)?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            document.getElementById(inputId)?.click();
          }
        }}
        tabIndex={0}
        role="button"
        aria-label={label}
      >
        <Upload className="size-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground text-center">
          <span className="font-medium text-primary">Haz clic para seleccionar</span> o arrastra y suelta
        </p>
        <p className="text-xs text-muted-foreground">{formatos}</p>
        <Input
          id={inputId}
          type="file"
          accept={accept}
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </div>
    </div>
  );
}

export default FileUpload;
