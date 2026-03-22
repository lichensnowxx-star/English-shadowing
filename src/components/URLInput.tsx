'use client';

import { useState } from 'react';

interface URLInputProps {
  onSubmit: (url: string) => void;
  loading?: boolean;
}

export function URLInput({ onSubmit, loading }: URLInputProps) {
  const [url, setUrl] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (url.trim()) {
      onSubmit(url.trim());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full space-y-3">
      <div>
        <label htmlFor="youtube-url" className="block text-sm font-medium text-gray-700 mb-1">
          YouTube 视频 URL
        </label>
        <input
          id="youtube-url"
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://www.youtube.com/watch?v=..."
          disabled={loading}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:bg-gray-100"
        />
      </div>
      <button
        type="submit"
        disabled={loading || !url.trim()}
        className="w-full bg-blue-600 text-white py-2 px-4 rounded-lg hover:bg-blue-700 disabled:bg-gray-400 transition-colors"
      >
        {loading ? '加载中...' : '开始练习'}
      </button>
    </form>
  );
}
