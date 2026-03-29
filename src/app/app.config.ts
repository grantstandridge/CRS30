import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { provideRouter } from '@angular/router';
import { UploadComponent } from './views/upload/upload.component';
import { PlaylistComponent } from './views/playlist/playlist.component';
 
export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideRouter([
      { path: '', component: UploadComponent },
      { path: 'playlist', component: PlaylistComponent },
      { path: '**', redirectTo: '' },
    ]),
  ]
};