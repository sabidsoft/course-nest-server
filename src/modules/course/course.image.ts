import type { Request, Response } from 'express';
import { v2 as cloudinary } from 'cloudinary';
import sharp from 'sharp';
import { sendResponse } from '../../utils/sendResponse.js';

export async function uploadImage(
  req: Request,
  res: Response
) {
  // Check Image
  if (!Buffer.isBuffer(req.body) || !req.body.length) {
    return sendResponse(
      res,
      400,
      'Select a JPG, PNG or WebP image.'
    );
  }

  let image: Buffer;

  // Validate and Compress Image
  try {
    const source = sharp(req.body, {
      limitInputPixels: 25000000,
    });

    const info = await source.metadata();

    if (!['jpeg', 'png', 'webp'].includes(info.format)) {
      return sendResponse(
        res,
        400,
        'Unsupported image format.'
      );
    }

    image = await source
      .rotate()
      .resize(1280, 720, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
  } catch {
    return sendResponse(
      res,
      400,
      'Invalid image or more than 25 megapixels.'
    );
  }

  // Cloudinary Credentials
  const {
    CLOUDINARY_CLOUD_NAME,
    CLOUDINARY_API_KEY,
    CLOUDINARY_API_SECRET,
  } = process.env;

  if (
    !CLOUDINARY_CLOUD_NAME ||
    !CLOUDINARY_API_KEY ||
    !CLOUDINARY_API_SECRET
  ) {
    return sendResponse(
      res,
      503,
      'Image upload is not configured.'
    );
  }

  // Upload Image
  try {
    const result = await cloudinary.uploader.upload(
      'data:image/webp;base64,' + image.toString('base64'),
      {
        cloud_name: CLOUDINARY_CLOUD_NAME,
        api_key: CLOUDINARY_API_KEY,
        api_secret: CLOUDINARY_API_SECRET,
        folder: 'coursenest/courses',
        resource_type: 'image',
      }
    );

    return sendResponse(res, 201, 'Image uploaded', {
      imageUrl: result.secure_url,
    });
  } catch {
    return sendResponse(
      res,
      502,
      'Image upload failed. Please try again.'
    );
  }
}