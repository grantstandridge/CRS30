import {
  Component,
  OnInit,
  ViewChild,
  ElementRef,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  signal,
  computed,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FirebaseService, UploadEntry } from '../../services/firebase.service';

@Component({
  selector: 'app-playlist',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './playlist.component.html',
  styleUrls: ['./playlist.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlaylistComponent implements OnInit {
  @ViewChild('player') player!: ElementRef<HTMLVideoElement>;

  loading = true;
  error = '';

  private _uploads = signal<UploadEntry[]>([]);
  private _activeIndex = signal<number>(0);

  uploads = computed(() => this._uploads());
  activeIndex = computed(() => this._activeIndex());
  activeClip = computed(() => this._uploads()[this._activeIndex()] ?? null);

  constructor(
    private firebaseService: FirebaseService,
    private cdr: ChangeDetectorRef
  ) {}

  async ngOnInit() {
    try {
      const data = await this.firebaseService.getUploads();
      this._uploads.set(data);
    } catch (e: any) {
      this.error = e.message || 'Failed to load clips.';
    } finally {
      this.loading = false;
      this.cdr.markForCheck();
    }
  }

  selectClip(index: number) {
    this._activeIndex.set(index);
    this.cdr.markForCheck();
    // Let the DOM update then play
    setTimeout(() => {
      const el = this.player?.nativeElement;
      if (el) { el.load(); el.play(); }
    }, 50);
  }

  prev() {
    if (this._activeIndex() > 0) this.selectClip(this._activeIndex() - 1);
  }

  next() {
    if (this._activeIndex() < this._uploads().length - 1)
      this.selectClip(this._activeIndex() + 1);
  }

  onEnded() {
    if (this._activeIndex() < this._uploads().length - 1) this.next();
  }

  formatDate(iso: string): string {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  }

  formatIndex(i: number): string {
    return (i + 1).toString().padStart(2, '0');
  }
}