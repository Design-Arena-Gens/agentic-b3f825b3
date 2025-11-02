'use client';

import { useRef, useState, useEffect } from 'react';

interface PoseEstimation {
  pitch: number;
  yaw: number;
  roll: number;
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [pose, setPose] = useState<PoseEstimation | null>(null);
  const [imageLoaded, setImageLoaded] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string>('');

  const estimatePose = async (imageElement: HTMLImageElement) => {
    setProcessing(true);
    setError('');

    try {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Set canvas size to match image
      canvas.width = imageElement.width;
      canvas.height = imageElement.height;

      // Draw image
      ctx.drawImage(imageElement, 0, 0);

      // Get image data for processing
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);

      // Simple face detection using image analysis
      // This is a fast approximation - in production you'd use MediaPipe Face Mesh
      const { width, height, data } = imageData;

      // Find face region by detecting skin tones (fast heuristic)
      let leftMost = width, rightMost = 0, topMost = height, bottomMost = 0;
      let facePixels = 0;

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const idx = (y * width + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          // Skin tone detection (simplified)
          if (r > 95 && g > 40 && b > 20 &&
              r > g && r > b &&
              Math.abs(r - g) > 15) {
            facePixels++;
            if (x < leftMost) leftMost = x;
            if (x > rightMost) rightMost = x;
            if (y < topMost) topMost = y;
            if (y > bottomMost) bottomMost = y;
          }
        }
      }

      if (facePixels < 100) {
        setError('No face detected in image');
        setProcessing(false);
        return;
      }

      // Calculate face bounding box
      const faceWidth = rightMost - leftMost;
      const faceHeight = bottomMost - topMost;
      const centerX = (leftMost + rightMost) / 2;
      const centerY = (topMost + bottomMost) / 2;

      // Draw face bounding box
      ctx.strokeStyle = '#00ff00';
      ctx.lineWidth = 3;
      ctx.strokeRect(leftMost, topMost, faceWidth, faceHeight);

      // Estimate pose based on face position and proportions
      // Yaw: horizontal rotation (-90 to +90 degrees)
      const imageCenterX = width / 2;
      const offsetX = centerX - imageCenterX;
      const yaw = (offsetX / width) * 90;

      // Pitch: vertical rotation (-90 to +90 degrees)
      const imageCenterY = height / 2;
      const offsetY = centerY - imageCenterY;
      const pitch = (offsetY / height) * 60;

      // Roll: tilt rotation (estimated from face aspect ratio)
      const aspectRatio = faceWidth / faceHeight;
      const roll = (aspectRatio - 0.75) * 30;

      // Draw pose axes
      const axisLength = Math.min(faceWidth, faceHeight) * 0.4;
      const noseX = centerX;
      const noseY = centerY;

      // Z-axis (blue - forward)
      const yawRad = (yaw * Math.PI) / 180;
      const pitchRad = (pitch * Math.PI) / 180;

      ctx.strokeStyle = '#0000ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(noseX, noseY);
      ctx.lineTo(
        noseX + Math.sin(yawRad) * axisLength,
        noseY - Math.sin(pitchRad) * axisLength
      );
      ctx.stroke();

      // X-axis (red - right)
      ctx.strokeStyle = '#ff0000';
      ctx.beginPath();
      ctx.moveTo(noseX, noseY);
      ctx.lineTo(noseX + axisLength * 0.7, noseY);
      ctx.stroke();

      // Y-axis (green - up)
      ctx.strokeStyle = '#00ff00';
      ctx.beginPath();
      ctx.moveTo(noseX, noseY);
      ctx.lineTo(noseX, noseY - axisLength * 0.7);
      ctx.stroke();

      setPose({
        pitch: Math.round(pitch * 10) / 10,
        yaw: Math.round(yaw * 10) / 10,
        roll: Math.round(roll * 10) / 10,
      });
    } catch (err) {
      setError('Error processing image: ' + (err as Error).message);
    } finally {
      setProcessing(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        setImageLoaded(true);
        estimatePose(img);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleImageUrl = () => {
    const url = prompt('Enter image URL:');
    if (!url) return;

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      setImageLoaded(true);
      estimatePose(img);
    };
    img.onerror = () => {
      setError('Failed to load image from URL');
    };
    img.src = url;
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      padding: '40px 20px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
    }}>
      <div style={{
        maxWidth: '1200px',
        width: '100%',
      }}>
        <h1 style={{
          color: 'white',
          fontSize: '48px',
          marginBottom: '10px',
          textAlign: 'center',
          fontWeight: 'bold',
        }}>
          Face Pose Estimator
        </h1>
        <p style={{
          color: 'rgba(255,255,255,0.9)',
          fontSize: '18px',
          marginBottom: '40px',
          textAlign: 'center',
        }}>
          Fast face pose estimation - Upload an image or provide a URL
        </p>

        <div style={{
          display: 'flex',
          gap: '20px',
          justifyContent: 'center',
          marginBottom: '30px',
          flexWrap: 'wrap',
        }}>
          <label style={{
            background: 'white',
            color: '#667eea',
            padding: '15px 30px',
            borderRadius: '8px',
            cursor: 'pointer',
            fontWeight: '600',
            fontSize: '16px',
            boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
            transition: 'transform 0.2s',
          }}
          onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
          onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            Upload Image
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              style={{ display: 'none' }}
            />
          </label>

          <button
            onClick={handleImageUrl}
            style={{
              background: 'white',
              color: '#667eea',
              padding: '15px 30px',
              borderRadius: '8px',
              cursor: 'pointer',
              fontWeight: '600',
              fontSize: '16px',
              border: 'none',
              boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
              transition: 'transform 0.2s',
            }}
            onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
            onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
          >
            Load from URL
          </button>
        </div>

        {processing && (
          <div style={{
            background: 'rgba(255,255,255,0.95)',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '20px',
            textAlign: 'center',
            color: '#667eea',
            fontWeight: '600',
          }}>
            Processing image...
          </div>
        )}

        {error && (
          <div style={{
            background: 'rgba(255,100,100,0.95)',
            borderRadius: '12px',
            padding: '20px',
            marginBottom: '20px',
            textAlign: 'center',
            color: 'white',
            fontWeight: '600',
          }}>
            {error}
          </div>
        )}

        {pose && (
          <div style={{
            background: 'rgba(255,255,255,0.95)',
            borderRadius: '12px',
            padding: '30px',
            marginBottom: '30px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          }}>
            <h2 style={{
              color: '#667eea',
              fontSize: '28px',
              marginBottom: '20px',
              fontWeight: 'bold',
            }}>
              Pose Estimation Results
            </h2>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '20px',
            }}>
              <div style={{
                background: '#f0f4ff',
                padding: '20px',
                borderRadius: '8px',
              }}>
                <div style={{ fontSize: '14px', color: '#666', marginBottom: '5px' }}>
                  Pitch (Up/Down)
                </div>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#667eea' }}>
                  {pose.pitch}°
                </div>
              </div>
              <div style={{
                background: '#f0f4ff',
                padding: '20px',
                borderRadius: '8px',
              }}>
                <div style={{ fontSize: '14px', color: '#666', marginBottom: '5px' }}>
                  Yaw (Left/Right)
                </div>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#667eea' }}>
                  {pose.yaw}°
                </div>
              </div>
              <div style={{
                background: '#f0f4ff',
                padding: '20px',
                borderRadius: '8px',
              }}>
                <div style={{ fontSize: '14px', color: '#666', marginBottom: '5px' }}>
                  Roll (Tilt)
                </div>
                <div style={{ fontSize: '32px', fontWeight: 'bold', color: '#667eea' }}>
                  {pose.roll}°
                </div>
              </div>
            </div>
          </div>
        )}

        {imageLoaded && (
          <div style={{
            background: 'white',
            borderRadius: '12px',
            padding: '20px',
            boxShadow: '0 10px 25px rgba(0,0,0,0.2)',
          }}>
            <canvas
              ref={canvasRef}
              style={{
                maxWidth: '100%',
                height: 'auto',
                display: 'block',
                borderRadius: '8px',
              }}
            />
            <div style={{
              marginTop: '15px',
              fontSize: '14px',
              color: '#666',
              textAlign: 'center',
            }}>
              <strong>Legend:</strong> Green box = face | Blue line = forward direction | Red line = right | Green line = up
            </div>
          </div>
        )}

        {!imageLoaded && (
          <div style={{
            background: 'rgba(255,255,255,0.1)',
            borderRadius: '12px',
            padding: '80px 40px',
            textAlign: 'center',
            border: '2px dashed rgba(255,255,255,0.3)',
          }}>
            <div style={{
              fontSize: '64px',
              marginBottom: '20px',
            }}>
              📷
            </div>
            <div style={{
              color: 'white',
              fontSize: '20px',
              fontWeight: '600',
            }}>
              Upload an image to get started
            </div>
            <div style={{
              color: 'rgba(255,255,255,0.8)',
              fontSize: '16px',
              marginTop: '10px',
            }}>
              The pose estimation is fast and runs entirely in your browser
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
