import { Component, ElementRef, ViewChild, OnDestroy, ChangeDetectionStrategy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { UploadService, UploadRecord } from '../../services/upload.service';

type UploadState = 'idle' | 'recording' | 'preview' | 'uploading' | 'success' | 'error';

@Component({
  selector: 'app-upload',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './upload.component.html',
  styleUrls: ['./upload.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UploadComponent implements OnDestroy {
  @ViewChild('videoPreview') videoPreview!: ElementRef<HTMLVideoElement>;
  @ViewChild('livePreview') livePreview!: ElementRef<HTMLVideoElement>;
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  form: FormGroup;
  state: UploadState = 'idle';
  uploadProgress = 0;
  errorMessage = '';

  private mediaStream: MediaStream | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];

  recordedBlob: Blob | null = null;
  attachedFile: File | null = null;
  previewUrl: string | null = null;
  isRecording = false;
  recordingSeconds = 0;
  private recordingTimer: any;

  constructor(private fb: FormBuilder, private uploadService: UploadService, private cdr: ChangeDetectorRef) {
    const UA = navigator.userAgent;
    this.form = this.fb.group({
      fullName: ['', [Validators.required, Validators.minLength(2)]],
      email: ['', [Validators.email]],
      mobile: [''],
    }, { validators: this.atLeastOneContact });
  }

  atLeastOneContact(group: FormGroup) {
    const email = group.get('email')?.value;
    const mobile = group.get('mobile')?.value;
    return (email || mobile) ? null : { contactRequired: true };
  }

  get videoReady(): boolean {
    return !!(this.recordedBlob || this.attachedFile);
  }

  // ── File attachment ──────────────────────────────────────────
  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      this.errorMessage = 'Please select a video file.';
      return;
    }
    if (file.size > ( 50 * 1024 * 1024 ) ){
      this.errorMessage = 'Video must be under 50 MB. Try trimming the clip or recording at 720p quality first.<br><br>You can <em>compress</em> your already-recorded video easily by navigating to <a href="https://www.freeconvert.com/video-compressor" target="_blank">freeconvert.com/video-compressor</a>, uploading your clip, and selecting the gear icon. Then, choose <strong>Target a file size (MB)</strong> from the Compression Method menu and type <strong>45</strong> in the Target Size (MB) field. Finally, click <strong>Apply Settings</strong> and then <strong>Compress Now! &rarr;</strong>. You\'ll be given the option to download the compressed video when it\'s ready and then you can re-upload it here.';
      this.fileInput.nativeElement.value = '';
      return;
    }
    this.attachedFile = file;
    this.recordedBlob = null;
    this.previewUrl = URL.createObjectURL(file);
    this.state = 'preview';
  }

  triggerFileInput() {
    this.fileInput.nativeElement.click();
  }

  // ── Camera recording ─────────────────────────────────────────
  async startCamera() {
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      this.state = 'recording';
      this.cdr.markForCheck();
      setTimeout(() => {
        if (this.livePreview) {
          this.livePreview.nativeElement.srcObject = this.mediaStream;
        }
      }, 50);
    } catch {
      this.errorMessage = 'Camera access denied. Please allow camera permissions and try again.';
      this.cdr.markForCheck();
    }
  }

  startRecording() {
    if (!this.mediaStream) return;
    this.recordedChunks = [];
    const OPTIONS: MediaRecorderOptions = { videoBitsPerSecond: 1_000_000 };
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')) {
      OPTIONS.mimeType = 'video/webm;codecs=vp9,opus';
    }
    this.mediaRecorder = new MediaRecorder(this.mediaStream, OPTIONS);
    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.recordedChunks.push(e.data);
    };
    this.mediaRecorder.onstop = () => this.onRecordingStop();
    this.mediaRecorder.start(1000);
    this.isRecording = true;
    this.recordingSeconds = 0;
    this.recordingTimer = setInterval(() => {
      this.recordingSeconds++;
      this.cdr.markForCheck();
      if (this.recordingSeconds >= 300) {
        this.stopRecording();
      }
    }, 1000);
  }

  stopRecording() {
    this.mediaRecorder?.stop();
    this.isRecording = false;
    clearInterval(this.recordingTimer);
    this.mediaStream?.getTracks().forEach(t => t.stop());
    this.mediaStream = null;
  }

  private onRecordingStop() {
    const MIME_TYPE = this.mediaRecorder?.mimeType || '';
    this.recordedBlob = new Blob(this.recordedChunks, { type: MIME_TYPE });
    this.attachedFile = null;
    this.previewUrl = URL.createObjectURL(this.recordedBlob);
    this.state = 'preview';
    this.cdr.markForCheck();
  }

  cancelCamera() {
    this.mediaStream?.getTracks().forEach(t => t.stop());
    this.mediaStream = null;
    this.state = 'idle';
  }

  retake() {
    this.recordedBlob = null;
    this.attachedFile = null;
    if (this.previewUrl) URL.revokeObjectURL(this.previewUrl);
    this.previewUrl = null;
    this.state = 'idle';
  }

  // ── Upload ───────────────────────────────────────────────────
  async submit() {
    if (!this.form.valid) { this.form.markAllAsTouched(); return; }
    if (!this.videoReady) { this.errorMessage = 'Please attach or record a video.'; return; }

    const videoBlob = this.recordedBlob ?? this.attachedFile!;
    const record: UploadRecord = {
      fullName: this.form.value.fullName,
      email: this.form.value.email || '',
      mobile: this.form.value.mobile || '',
      uploadedAt: new Date(),
    };

    this.state = 'uploading';
    this.uploadProgress = 0;

    this.uploadService.uploadVideo(videoBlob, record, (progress) => {
      this.uploadProgress = progress;
      this.cdr.markForCheck();
    }).then(() => {
      this.state = 'success';
      this.cdr.markForCheck();
    }).catch((err) => {
      this.errorMessage = err.message || 'Upload failed. Please try again.';
      this.state = 'error';
      this.cdr.markForCheck();
    });
  }

  reset() {
    this.form.reset();
    this.state = 'idle';
    this.recordedBlob = null;
    this.attachedFile = null;
    this.previewUrl = null;
    this.uploadProgress = 0;
    this.errorMessage = '';
  }

  formatTime(seconds: number): string {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  ngOnDestroy() {
    this.mediaStream?.getTracks().forEach(t => t.stop());
    clearInterval(this.recordingTimer);
  }
}
