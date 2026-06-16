'use client';

import { useState, useCallback, useRef } from 'react';
import Image from 'next/image';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Sparkles,
  Download,
  Loader2,
  ImageIcon,
  X,
  Settings2,
  Upload,
  ChevronDown,
  ChevronUp,
  Wand2,
  Trash2,
} from 'lucide-react';

// ---- Types ----
interface GeneratedImage {
  url: string;
  prompt: string;
  timestamp: number;
  config?: GenerateConfig;
}

interface GenerateConfig {
  model: string;
  size: string;
  watermark: boolean;
  optimizePrompt: boolean;
  referenceImages: string[];
  sequentialMode: boolean;
  sequentialCount: number;
}

const DEFAULT_CONFIG: GenerateConfig = {
  model: 'doubao-seedream-5-0-260128',
  size: '2K',
  watermark: true,
  optimizePrompt: false,
  referenceImages: [],
  sequentialMode: false,
  sequentialCount: 4,
};

const MODEL_OPTIONS = [
  { value: 'doubao-seedream-5-0-260128', label: 'SeeDream v5.0', desc: '最新模型，画质更强' },
  { value: 'doubao-seedream-4-5-251128', label: 'SeeDream v4.5', desc: '通用高质量' },
];

const SIZE_OPTIONS = [
  { value: '2K', label: '2K' },
  { value: '4K', label: '4K' },
];

// ---- Component ----
export default function Home() {
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [currentImages, setCurrentImages] = useState<GeneratedImage[]>([]);
  const [history, setHistory] = useState<GeneratedImage[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImage, setPreviewImage] = useState<GeneratedImage | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Config state
  const [configOpen, setConfigOpen] = useState(false);
  const [config, setConfig] = useState<GenerateConfig>(DEFAULT_CONFIG);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [refPreviewUrls, setRefPreviewUrls] = useState<string[]>([]);

  const hasCustomConfig =
    config.model !== DEFAULT_CONFIG.model ||
    config.size !== DEFAULT_CONFIG.size ||
    !config.watermark ||
    config.optimizePrompt ||
    config.referenceImages.length > 0 ||
    config.sequentialMode;

  // ---- Handlers ----
  const handleGenerate = useCallback(async () => {
    const trimmedPrompt = prompt.trim();
    if (!trimmedPrompt || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setCurrentImages([]);

    try {
      const body: Record<string, unknown> = {
        prompt: trimmedPrompt,
        model: config.model,
        size: config.size,
        watermark: config.watermark,
      };

      if (config.optimizePrompt) {
        body.optimizePromptMode = 'standard';
      }
      if (config.referenceImages.length > 0) {
        body.image = config.referenceImages;
      }
      if (config.sequentialMode) {
        body.sequentialImageGeneration = 'auto';
        body.sequentialImageGenerationMaxImages = config.sequentialCount;
      }

      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setError(data.error || '图像生成失败，请稍后重试');
        return;
      }

      const urls: string[] = data.imageUrls || [];
      if (urls.length === 0) {
        setError('未收到生成的图像');
        return;
      }

      const newImages: GeneratedImage[] = urls.map((url: string, i: number) => ({
        url,
        prompt: trimmedPrompt,
        timestamp: Date.now() + i,
        config: { ...config },
      }));

      setCurrentImages(newImages);
      setHistory((prev) => [...newImages, ...prev]);
    } catch {
      setError('网络请求失败，请检查网络连接后重试');
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, isGenerating, config]);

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

  // ---- Reference image upload ----
  const handleRefUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // Reset input so the same file can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = '';

    const remaining = 3 - config.referenceImages.length;
    if (remaining <= 0) return;

    const toUpload = Array.from(files).slice(0, remaining);
    setUploadingRef(true);

    try {
      for (const file of toUpload) {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json();
        if (!res.ok || !data.success) {
          setError(data.error || '参考图片上传失败');
          continue;
        }

        setConfig((prev) => ({
          ...prev,
          referenceImages: [...prev.referenceImages, data.url],
        }));
        setRefPreviewUrls((prev) => [...prev, URL.createObjectURL(file)]);
      }
    } catch {
      setError('参考图片上传失败，请重试');
    } finally {
      setUploadingRef(false);
    }
  }, [config.referenceImages.length]);

  const removeRefImage = useCallback((index: number) => {
    setConfig((prev) => ({
      ...prev,
      referenceImages: prev.referenceImages.filter((_, i) => i !== index),
    }));
    setRefPreviewUrls((prev) => {
      const url = prev[index];
      if (url) URL.revokeObjectURL(url);
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  // ---- Config summary text ----
  const configSummary = (() => {
    const parts: string[] = [];
    if (config.model !== DEFAULT_CONFIG.model) {
      const m = MODEL_OPTIONS.find((o) => o.value === config.model);
      if (m) parts.push(m.label);
    }
    if (config.size !== DEFAULT_CONFIG.size) parts.push(config.size);
    if (!config.watermark) parts.push('无水印');
    if (config.optimizePrompt) parts.push('Prompt 优化');
    if (config.referenceImages.length > 0) parts.push(`${config.referenceImages.length} 张参考图`);
    if (config.sequentialMode) parts.push(`连续 ${config.sequentialCount} 张`);
    return parts.length > 0 ? parts.join(' · ') : '默认配置';
  })();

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
      <main className="flex-1 max-w-5xl mx-auto w-full px-6 py-8 flex flex-col gap-6">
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

          {/* Config toggle bar */}
          <button
            type="button"
            onClick={() => setConfigOpen(!configOpen)}
            className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground transition-colors group w-full"
          >
            <Settings2 className="w-3.5 h-3.5" />
            <span className={hasCustomConfig ? 'text-[oklch(0.55_0.2_265)] font-medium' : ''}>
              {configSummary}
            </span>
            {configOpen ? (
              <ChevronUp className="w-3.5 h-3.5 ml-auto" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 ml-auto" />
            )}
          </button>

          {/* Expandable Config Panel */}
          {configOpen && (
            <div className="rounded-2xl border border-border/50 bg-[oklch(0.99_0_0)] p-5 space-y-5 animate-[fadeIn_0.2s_ease-out_forwards]">
              {/* Row 1: Model + Size */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">生成模型</label>
                  <Select
                    value={config.model}
                    onValueChange={(v: string) => setConfig((p) => ({ ...p, model: v }))}
                  >
                    <SelectTrigger className="w-full rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {MODEL_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          <div className="flex flex-col">
                            <span>{opt.label}</span>
                            <span className="text-xs text-muted-foreground">{opt.desc}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-medium text-muted-foreground">分辨率</label>
                  <Select
                    value={config.size}
                    onValueChange={(v: string) => setConfig((p) => ({ ...p, size: v }))}
                  >
                    <SelectTrigger className="w-full rounded-xl">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SIZE_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Row 2: Toggles */}
              <div className="flex flex-wrap gap-6">
                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={!config.watermark}
                    onCheckedChange={(v: boolean) => setConfig((p) => ({ ...p, watermark: !v }))}
                    id="watermark"
                  />
                  <label htmlFor="watermark" className="text-xs text-muted-foreground cursor-pointer">
                    去除水印
                  </label>
                </div>

                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={config.optimizePrompt}
                    onCheckedChange={(v: boolean) => setConfig((p) => ({ ...p, optimizePrompt: v }))}
                    id="optimize"
                  />
                  <label htmlFor="optimize" className="text-xs text-muted-foreground cursor-pointer flex items-center gap-1">
                    <Wand2 className="w-3 h-3" />
                    Prompt 优化
                  </label>
                </div>

                <div className="flex items-center gap-2.5">
                  <Switch
                    checked={config.sequentialMode}
                    onCheckedChange={(v: boolean) => setConfig((p) => ({ ...p, sequentialMode: v }))}
                    id="sequential"
                  />
                  <label htmlFor="sequential" className="text-xs text-muted-foreground cursor-pointer">
                    连续生成
                  </label>
                </div>
              </div>

              {/* Sequential count slider */}
              {config.sequentialMode && (
                <div className="space-y-2 pl-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs text-muted-foreground">生成数量</label>
                    <span className="text-xs font-medium text-foreground">{config.sequentialCount} 张</span>
                  </div>
                  <Slider
                    value={[config.sequentialCount]}
                    min={2}
                    max={15}
                    step={1}
                    onValueChange={([v]: number[]) => setConfig((p) => ({ ...p, sequentialCount: v }))}
                    className="w-full"
                  />
                </div>
              )}

              {/* Reference images upload */}
              <div className="space-y-2">
                <label className="text-xs font-medium text-muted-foreground">
                  参考图片（图生图）
                </label>
                <p className="text-xs text-muted-foreground/60">
                  上传参考图片，AI 将基于参考图和文本描述生成新图像，最多 3 张
                </p>
                <div className="flex gap-3 flex-wrap">
                  {refPreviewUrls.map((url, i) => (
                    <div key={i} className="relative group rounded-xl overflow-hidden w-20 h-20 bg-muted border border-border/50">
                      <Image
                        src={url}
                        alt={`参考图 ${i + 1}`}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                      <button
                        type="button"
                        onClick={() => removeRefImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                  {config.referenceImages.length < 3 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploadingRef}
                      className="w-20 h-20 rounded-xl border-2 border-dashed border-border/50 hover:border-[oklch(0.55_0.2_265)] transition-colors flex flex-col items-center justify-center gap-1 text-muted-foreground/60 hover:text-[oklch(0.55_0.2_265)] disabled:opacity-50"
                    >
                      {uploadingRef ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <>
                          <Upload className="w-4 h-4" />
                          <span className="text-[10px]">上传</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  multiple
                  onChange={handleRefUpload}
                  className="hidden"
                />
              </div>
            </div>
          )}

          <p className="text-xs text-muted-foreground/60 pl-1">
            按 Enter 快速生成，Shift + Enter 换行
          </p>
        </section>

        {/* Error Message */}
        {error && (
          <div className="flex items-center gap-2 p-4 rounded-xl bg-destructive/5 border border-destructive/20 text-destructive text-sm">
            <X className="w-4 h-4 shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="ml-auto text-destructive/60 hover:text-destructive"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Generating State */}
        {isGenerating && currentImages.length === 0 && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              正在生成图像...
              {config.sequentialMode && ` (${config.sequentialCount} 张)`}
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

        {/* Results Display */}
        {currentImages.length > 0 && !isGenerating && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-medium text-muted-foreground">
                生成结果
                {currentImages.length > 1 && ` (${currentImages.length} 张)`}
              </h2>
              {currentImages.length === 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleDownload(currentImages[0].url, `ai-image-${currentImages[0].timestamp}.png`)}
                  className="text-muted-foreground hover:text-foreground h-8"
                >
                  <Download className="w-4 h-4 mr-1.5" />
                  下载
                </Button>
              )}
            </div>

            {currentImages.length === 1 ? (
              /* Single image: large display */
              <div
                className="rounded-2xl overflow-hidden bg-[oklch(0.12_0_0)] cursor-pointer group relative"
                onClick={() => handlePreview(currentImages[0])}
              >
                <Image
                  src={currentImages[0].url}
                  alt={currentImages[0].prompt}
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
            ) : (
              /* Multiple images: grid */
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {currentImages.map((image, i) => (
                  <div
                    key={image.timestamp}
                    className="group relative rounded-xl overflow-hidden bg-[oklch(0.12_0_0)] aspect-square cursor-pointer"
                    onClick={() => handlePreview(image)}
                  >
                    <Image
                      src={image.url}
                      alt={`${image.prompt} - ${i + 1}`}
                      fill
                      className="object-cover opacity-0 animate-[fadeIn_0.3s_ease-out_forwards] group-hover:scale-105 transition-transform duration-300"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                      <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between">
                        <span className="text-white text-xs font-medium">{i + 1}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e: React.MouseEvent) => {
                            e.stopPropagation();
                            handleDownload(image.url, `ai-image-${image.timestamp}.png`);
                          }}
                          className="text-white/60 hover:text-white hover:bg-white/10 h-6 w-6 p-0"
                        >
                          <Download className="w-3 h-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <p className="text-xs text-muted-foreground/60 pl-1 line-clamp-2">
              {currentImages[0].prompt}
            </p>
          </section>
        )}

        {/* History */}
        {history.length > currentImages.length && (
          <section className="space-y-3">
            <h2 className="text-sm font-medium text-muted-foreground">
              历史记录
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {history.slice(currentImages.length).map((image) => (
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
        {currentImages.length === 0 && !isGenerating && history.length === 0 && (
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
                  支持文生图、图生图、连续生成等多种模式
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
          <DialogDescription className="sr-only">查看生成的图像大图</DialogDescription>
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
                <div className="flex items-center gap-3 mt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      handleDownload(previewImage.url, `ai-image-${previewImage.timestamp}.png`)
                    }
                    className="text-white/60 hover:text-white hover:bg-white/10 h-8"
                  >
                    <Download className="w-4 h-4 mr-1.5" />
                    下载图片
                  </Button>
                  {previewImage.config && (
                    <span className="text-white/30 text-xs">
                      {previewImage.config.model === 'doubao-seedream-5-0-260128' ? 'v5.0' : 'v4.5'}
                      {' · '}
                      {previewImage.config.size}
                      {!previewImage.config.watermark && ' · 无水印'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
