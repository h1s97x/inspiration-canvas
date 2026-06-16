'use client';

import { useState, useCallback, useRef } from 'react';
import Image from 'next/image';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from '@/components/ui/dialog';
import { Sparkles, Download, Loader2, ImageIcon, X } from 'lucide-react';

interface GeneratedImage {
  url: string;
  prompt: string;
  timestamp: number;
}

export default function Home() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<GeneratedImage | null>(null);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<GeneratedImage | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleGenerate = useCallback(async () => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setCurrentImage(null);

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: trimmedPrompt, size: '2K' }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.error || '图像生成失败，请稍后重试');
        return;
      }

      const imageUrl = data.imageUrls?.[0];
      if (!imageUrl) {
        setError('未收到生成的图像');
        return;
      }

      const newImage: GeneratedImage = {
        url: imageUrl,
        prompt: trimmedPrompt,
        timestamp: Date.now(),
      };

      setCurrentImage(newImage);
      setHistory((prev) => [newImage, ...prev]);
    } catch {
      setError('网络请求失败，请检查网络连接后重试');
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, isGenerating]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleGenerate();
      }
    },
    [handleGenerate]
  );

  const handleDownload = useCallback(async (url: string, fileName: string) => {
    try {
      const res = await fetch(url);
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      link.click();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      // download failed silently
    }
  }, []);

  const handlePreview = useCallback((image: GeneratedImage) => {
    setPreviewImage(image);
    setPreviewOpen(true);
  }, []);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center gap-3">
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[oklch(0.55_0.2_265)] text-white">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight text-foreground leading-tight">
              灵感画布
            </h1>
            <p className="text-xs text-muted-foreground leading-tight">
              用文字描绘想象，AI 为你生成图像
            </p>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8 flex flex-col gap-8">
        {/* Input Area */}
        <section className="space-y-3">
          <div className="relative">
            <Textarea
              ref={textareaRef}
              value={prompt}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="描述你想要生成的图像，例如：一只橘色的猫咪在阳光下打盹，水彩画风格..."
              className="w-full min-h-[100px] max-h-[160px] resize-none text-base leading-relaxed pr-24 bg-[oklch(0.99_0_0)] border-border/60 focus:border-[oklch(0.55_0.2_265)] focus:ring-[oklch(0.55_0.2_265)/20] rounded-2xl p-5 shadow-sm placeholder:text-muted-foreground/60"
              disabled={isGenerating}
            />
            <Button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="absolute bottom-4 right-4 bg-[oklch(0.55_0.2_265)] hover:bg-[oklch(0.50_0.2_265)] text-white rounded-xl h-10 px-5 shadow-md hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-md"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  生成中
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  生成
                </>
              )}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground/60 pl-1">
            按 Enter 快速生成，Shift + Enter 换行
          </p>
        </section>

        {/* Error Message */}
        {error && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-destructive/5 border border-destructive/20 text-destructive text-sm">
            <X className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Current Image Display */}
        {isGenerating && !currentImage && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              正在生成图像...
            </h2>
            <div className="rounded-2xl overflow-hidden bg-[oklch(0.12_0_0)] aspect-[16/10] flex items-center justify-center">
              <div className="space-y-4 text-center">
                <div className="mx-auto w-16 h-16 rounded-2xl bg-white/5 flex items-center justify-center">
                  <ImageIcon className="w-8 h-8 text-white/20" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-3 w-48 mx-auto bg-white/10" />
                  <Skeleton className="h-3 w-32 mx-auto bg-white/10" />
                </div>
                <p className="text-white/30 text-sm">AI 正在绘制你的想象...</p>
              </div>
            </div>
          </section>
        )}

        {currentImage && !isGenerating && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted-foreground">
                生成结果
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDownload(currentImage.url, `ai-image-${currentImage.timestamp}.png`)}
                className="text-muted-foreground hover:text-foreground h-8"
              >
                <Download className="w-4 h-4 mr-1.5" />
                下载
              </Button>
            </div>
            <div
              className="rounded-2xl overflow-hidden bg-[oklch(0.12_0_0)] cursor-pointer group relative"
              onClick={() => handlePreview(currentImage)}
            >
              <Image
                src={currentImage.url}
                alt={currentImage.prompt}
                width={1280}
                height={800}
                className="w-full h-auto object-contain opacity-0 animate-[fadeIn_0.3s_ease-out_forwards]"
                unoptimized
              />
              <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors duration-200 flex items-center justify-center">
                <span className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 text-white text-sm bg-black/50 px-3 py-1.5 rounded-lg backdrop-blur-sm">
                  点击预览大图
                </span>
              </div>
            </div>
            <p className="text-xs text-muted-foreground/60 pl-1 line-clamp-2">
              {currentImage.prompt}
            </p>
          </section>
        )}

        {/* History */}
        {history.length > 1 && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground">
              历史记录
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {history.slice(1).map((image) => (
                <div
                  key={image.timestamp}
                  className="group relative rounded-xl overflow-hidden bg-[oklch(0.12_0_0)] aspect-square cursor-pointer"
                  onClick={() => handlePreview(image)}
                >
                  <Image
                    src={image.url}
                    alt={image.prompt}
                    fill
                    className="object-cover opacity-0 animate-[fadeIn_0.3s_ease-out_forwards] group-hover:scale-105 transition-transform duration-300"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                    <p className="absolute bottom-2 left-2 right-2 text-white text-xs line-clamp-2">
                      {image.prompt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Empty State */}
        {!currentImage && !isGenerating && history.length === 0 && (
          <section className="flex-1 flex items-center justify-center py-20">
            <div className="text-center space-y-4">
              <div className="mx-auto w-20 h-20 rounded-3xl bg-muted/50 flex items-center justify-center">
                <ImageIcon className="w-10 h-10 text-muted-foreground/40" />
              </div>
              <div className="space-y-1">
                <p className="text-muted-foreground text-sm font-medium">
                  在上方输入你的想象
                </p>
                <p className="text-muted-foreground/50 text-xs">
                  AI 将为你生成对应的图像
                </p>
              </div>
            </div>
          </section>
        )}
      </main>

      {/* Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-4xl w-[95vw] p-0 overflow-hidden bg-[oklch(0.12_0_0)] border-white/10">
          <DialogTitle className="sr-only">图像预览</DialogTitle>
          {previewImage && (
            <div className="relative">
              <Image
                src={previewImage.url}
                alt={previewImage.prompt}
                width={1280}
                height={800}
                className="w-full h-auto object-contain"
                unoptimized
              />
              <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/80 to-transparent">
                <p className="text-white/80 text-sm line-clamp-2">
                  {previewImage.prompt}
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    handleDownload(previewImage.url, `ai-image-${previewImage.timestamp}.png`)
                  }
                  className="mt-2 text-white/60 hover:text-white hover:bg-white/10 h-8"
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  下载图片
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
