// Simple base64 image handler for demo
// In production, use Cloudinary SDK or AWS S3

const uploadImage = async (base64Image) => {
  try {
    // For demo: return a placeholder
    // In production: upload to Cloudinary/S3
    
    if (!base64Image || !base64Image.startsWith('data:image')) {
      return 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=400';
    }

    // TODO: Implement actual Cloudinary upload
    // const cloudinary = require('cloudinary').v2;
    // const result = await cloudinary.uploader.upload(base64Image);
    // return result.secure_url;

    // For now, return the base64 (not recommended for production)
    return base64Image;
  } catch (error) {
    console.error('Image upload error:', error);
    throw new Error('Image upload failed');
  }
};

module.exports = { uploadImage };
