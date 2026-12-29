import React, { useCallback, useEffect, useState } from 'react';
import { X, BoxSelect, Maximize2, Download } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';
import { loadModelViewer } from '../lib/cdn';
import { downloadMedia, mediaFilename } from '../services/download';

interface ArModelBlockProps {
  value: string;
  onUpload: (url: string) => void;
  isEditable: boolean;
}

// Kept as data, not as a blob: address, which would stop working on reload.
const readModel = (file: File, done: (url: string) => void) => {
  const reader = new FileReader();
  reader.onload = () => done(String(reader.result));
  reader.readAsDataURL(file);
};

const ArModelBlock: React.FC<ArModelBlockProps> = ({ value, onUpload, isEditable }) => {
  const { t } = useLanguage();
  const [isDragging, setIsDragging] = useState(false);
  useEffect(() => { if (value) loadModelViewer().catch((e) => console.warn('[3d]', e.message)); }, [value]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    if (isEditable) setIsDragging(true);
  }, [isEditable]);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (!isEditable) return;

    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith('.glb') || file.name.endsWith('.gltf'))) {
      readModel(file, onUpload);
    }
  }, [isEditable, onUpload]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && (file.name.endsWith('.glb') || file.name.endsWith('.gltf'))) {
      readModel(file, onUpload);
    }
  }, [onUpload]);

  // Use a variable cast to any to avoid TypeScript errors with the custom element
  const ModelViewer = 'model-viewer' as any;

  if (!value && isEditable) {
    return (
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`bm-drop ${isDragging ? 'bm-on' : ''}`}
      >
        <BoxSelect size={32} strokeWidth={1.8} />
        <p><b>{t('ar.title')}</b></p>
        <p className="bm-dim">{t('ar.dropHint')}</p>
        <input 
          type="file" 
          accept=".glb,.gltf"
          aria-label={t('ar.dropHint')}
          onChange={handleFileInput} 
          className="absolute inset-0 opacity-0 cursor-pointer"
        />
      </div>
    );
  }

  if (!value) return null;

  return (
    <div className="bm-bloc relative aspect-video">
      <ModelViewer src={value} ar ar-modes="webxr scene-viewer quick-look" camera-controls touch-action="pan-y" alt={t('ar.title')} shadow-intensity="1" auto-rotate style={{ width: '100%', height: '100%' }}>
        <button slot="ar-button" className="bm-btn absolute bottom-6 right-6"><Maximize2 size={20} /> {t('ui.seeInAr')}</button>
      </ModelViewer>
      <div className="absolute top-4 right-4 flex gap-2">
        <button className="bm-sq" onClick={() => downloadMedia(value, mediaFilename('modele-3d', 'glb'))} aria-label={t('ar.download')}><Download size={20} /></button>
        {isEditable && <button className="bm-sq" onClick={() => onUpload('')} aria-label={t('common.delete')}><X size={20} /></button>}
      </div>
    </div>
  );
};

export default ArModelBlock;
