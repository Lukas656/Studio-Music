import React from 'react';
import { StudioProvider, useStudio } from './context/StudioContext';
import { AppLayout } from './components/Layout';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { ArtistPage } from './pages/ArtistPage';
import { SongPage } from './pages/SongPage';
import { StudioPage } from './pages/StudioPage';
import { CreateSongPage } from './pages/CreateSongPage';
import { LibraryPage } from './pages/LibraryPage';
import { ProfilePage } from './pages/ProfilePage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutPage } from './pages/AboutPage';
import { TvReceiverPage } from './pages/TvReceiverPage';

const RouteView: React.FC = () => {
  const { route } = useStudio();

  if (route.page === 'tv') {
    return <TvReceiverPage roomCode={route.room} />;
  }

  const pageContent = (() => {
    switch (route.page) {
      case 'home':
        return <HomePage />;
      case 'explore':
        return (
          <ExplorePage
            key={`${route.query || ''}-${route.tab || 'all'}`}
            initialQuery={route.query}
            initialTab={route.tab}
          />
        );
      case 'artist':
        return <ArtistPage key={route.artistId} artistId={route.artistId} />;
      case 'song':
        return (
          <SongPage
            key="song-page"
            songId={route.songId}
            initialInstrument={route.instrument}
          />
        );
      case 'studio':
        return <StudioPage key={route.tab || 'sessions'} initialTab={route.tab} />;
      case 'create':
        return <CreateSongPage key={route.editSongId || 'new'} editSongId={route.editSongId} />;
      case 'library':
        return <LibraryPage key={route.tab || 'playlists'} initialTab={route.tab} />;
      case 'profile':
        return <ProfilePage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutPage />;
      default:
        return <HomePage />;
    }
  })();

  return <AppLayout>{pageContent}</AppLayout>;
};

export function App() {
  return (
    <StudioProvider>
      <RouteView />
    </StudioProvider>
  );
}

export default App;
