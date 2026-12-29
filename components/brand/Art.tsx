import React, { useEffect, useState } from 'react';
import { Course } from '../../types';
import { hash } from '../../lib/course';

// Colour photographs from Unsplash, shipped with the app (public/covers).
const DRAWN = ['cosmos', 'photo', 'python', 'nego', 'cell'];
const SPARE = ['montagne', 'livres', 'peinture', 'pont'];
export const coverUrl = (c: Pick<Course, 'id' | 'title' | 'image'>): string => {
  const src = c.image || '';
  if (src.startsWith('art:')) return `/covers/${DRAWN.includes(src.slice(4)) ? src.slice(4) : SPARE[0]}.webp`;
  if (src && !src.startsWith('seed:')) return src;
  return `/covers/${SPARE[hash(src || c.title || c.id) % SPARE.length]}.webp`;
};

const Art: React.FC<{ course: Pick<Course, 'id' | 'title' | 'image'>; alt?: string }> = ({ course, alt = '' }) => {
  const [bad, setBad] = useState(false);
  const src = coverUrl(course);
  useEffect(() => setBad(false), [src]);
  // A picture that no longer loads gives way to a photo of the app.
  return <img src={bad ? coverUrl({ id: course.id, title: course.title, image: '' }) : src} alt={alt} onError={() => setBad(true)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
};

export default Art;
