import { NextRequest, NextResponse } from 'next/server';
import { ImageGenerationClient, Config, HeaderUtils } from 'coze-coding-dev-sdk';

interface GenerateRequestBody {
  prompt: string;
  model?: string;
  size?: string;
  watermark?: boolean;
  optimizePromptMode?: string;
  image?: string | string[];
  sequentialImageGeneration?: 'auto' | 'disabled';
  sequentialImageGenerationMaxImages?: number;
}

const VALID_MODELS = [
  'doubao-seedream-5-0-260128',
  'doubao-seedream-4-5-251128',
];

const VALID_SIZES = ['2K', '4K'];

// Custom size format: WIDTHxHEIGHT (2560x1440 ~ 4096x4096)
function isValidCustomSize(size: string): boolean {
  const match = size.match(/^(\d+)x(\d+)$/i);
  if (!match) return false;
  const w = parseInt(match[1], 10);
  const h = parseInt(match[2], 10);
  return w >= 2560 && w <= 4096 && h >= 1440 && h <= 4096;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      prompt,
      model,
      size,
      watermark,
      optimizePromptMode,
      image,
      sequentialImageGeneration,
      sequentialImageGenerationMaxImages,
    } = body;

    // Validate prompt
    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return NextResponse.json(
        { error: '请输入图像描述文本' },
        { status: 400 }
      );
    }
    if (prompt.length > 2000) {
      return NextResponse.json(
        { error: '描述文本过长，请控制在 2000 字以内' },
        { status: 400 }
      );
    }

    // Validate model
    if (model && !VALID_MODELS.includes(model)) {
      return NextResponse.json(
        { error: '不支持的模型，请选择有效模型' },
        { status: 400 }
      );
    }

    // Validate size
    const sizeStr = size || '2K';
    if (!VALID_SIZES.includes(sizeStr) && !isValidCustomSize(sizeStr)) {
      return NextResponse.json(
        { error: '无效的图像尺寸，支持 2K、4K 或自定义格式（如 2560x1440）' },
        { status: 400 }
      );
    }

    // Validate reference images
    if (image !== undefined) {
      const images = Array.isArray(image) ? image : [image];
      for (const img of images) {
        if (typeof img !== 'string' || !img.startsWith('http')) {
          return NextResponse.json(
            { error: '参考图片 URL 格式无效，必须是有效的 HTTP URL' },
            { status: 400 }
          );
        }
      }
    }

    // Validate sequential generation
    if (sequentialImageGeneration !== undefined && !['auto', 'disabled'].includes(sequentialImageGeneration)) {
      return NextResponse.json(
        { error: '无效的连续生成模式' },
        { status: 400 }
      );
    }
    if (sequentialImageGenerationMaxImages !== undefined) {
      const num = Number(sequentialImageGenerationMaxImages);
      if (!Number.isInteger(num) || num < 1 || num > 15) {
        return NextResponse.json(
          { error: '连续生成图片数量需在 1-15 之间' },
          { status: 400 }
        );
      }
    }

    const customHeaders = HeaderUtils.extractForwardHeaders(request.headers);
    const config = new Config();
    const client = new ImageGenerationClient(config, customHeaders);

    const generateParams: GenerateRequestBody = {
      prompt: prompt.trim(),
      size: sizeStr,
    };

    if (model) generateParams.model = model;
    if (watermark !== undefined) generateParams.watermark = watermark;
    if (optimizePromptMode) generateParams.optimizePromptMode = optimizePromptMode;
    if (image) generateParams.image = image;
    if (sequentialImageGeneration === 'auto') {
      generateParams.sequentialImageGeneration = 'auto';
      generateParams.sequentialImageGenerationMaxImages = sequentialImageGenerationMaxImages || 4;
    }

    const response = await client.generate(generateParams);
    const helper = client.getResponseHelper(response);

    if (helper.success) {
      return NextResponse.json({
        success: true,
        imageUrls: helper.imageUrls,
      });
    } else {
      const errorMsg = helper.errorMessages.length > 0
        ? helper.errorMessages.join('; ')
        : '图像生成失败，请稍后重试';
      return NextResponse.json(
        { success: false, error: errorMsg },
        { status: 500 }
      );
    }
  } catch (error) {
    console.error('Image generation error:', error);
    const message = error instanceof Error ? error.message : '服务器内部错误';
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
