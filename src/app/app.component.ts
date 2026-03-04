import { HttpClient } from '@angular/common/http';
import { Component, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface Book {
  id?:          any;
  title:        string;
  author:       string;
  genre:        string;
  publisher:    string;
  isbn:         string;
  year:         number | null;
  pages:        number | null;
  price:        number | null;
  language:     string;
  status:       string;
  edition:      string;
  description:  string;
}

const EMPTY_BOOK = (): Book => ({
  title: '', author: '', genre: '', publisher: '',
  isbn: '', year: null, pages: null, price: null,
  language: 'English', status: 'Available',
  edition: '', description: '',
});

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements OnInit {

  readonly APIUrl = 'http://localhost:5038/api/books/';

  constructor(private http: HttpClient) {}

  // ── Data ──────────────────────────────────────────────────
  books:   Book[] = [];
  query        = '';
  filterGenre  = '';
  filterStatus = '';
  view: 'grid' | 'table' = 'grid';
  sortCol  = 'title';
  sortDir: 'asc' | 'desc' = 'asc';
  saving   = false;
  errs: Record<string, string> = {};

  modal: { open: boolean; mode: 'add' | 'edit'; id?: any } =
    { open: false, mode: 'add' };

  draft: Book = EMPTY_BOOK();

  toast = { show: false, msg: '', err: false };
  private toastTimer: any;

  // ── Genres ────────────────────────────────────────────────
  readonly genres = [
    'Fiction', 'Non-Fiction', 'Mystery', 'Thriller', 'Romance',
    'Science Fiction', 'Fantasy', 'Horror', 'Biography', 'History',
    'Self-Help', 'Philosophy', 'Science', 'Technology', 'Children',
    'Young Adult', 'Poetry', 'Drama', 'Travel', 'Art',
  ];

  // ── Lifecycle ─────────────────────────────────────────────
  ngOnInit() { this.refreshBooks(); }

  // ── API ───────────────────────────────────────────────────
  refreshBooks() {
    this.http.get<Book[]>(this.APIUrl + 'GetBooks').subscribe({
      next:  (data) => { this.books = data; },
      error: ()     => { this.notify('Failed to load library.', true); }
    });
  }

  saveBook() {
    if (!this.validate()) return;
    this.saving = true;

    const fd = new FormData();
    Object.entries(this.draft).forEach(([k, v]) => {
      if (v !== null && v !== undefined) fd.append(k, String(v));
    });

    if (this.modal.mode === 'add') {
      this.http.post(this.APIUrl + 'AddBook', fd).subscribe({
        next: () => {
          this.notify(`"${this.draft.title}" added to the library.`);
          this.saving = false;
          this.closeModal();
          this.refreshBooks();
        },
        error: (e) => {
          this.notify(e.error?.message ?? 'Could not add book.', true);
          this.saving = false;
        }
      });
    } else {
      fd.append('id', this.modal.id);
      this.http.put(this.APIUrl + 'UpdateBook/' + this.modal.id, fd).subscribe({
        next: () => {
          this.notify(`"${this.draft.title}" updated.`);
          this.saving = false;
          this.closeModal();
          this.refreshBooks();
        },
        error: (e) => {
          this.notify(e.error?.message ?? 'Could not update book.', true);
          this.saving = false;
        }
      });
    }
  }

  deleteBook(id: any) {
    const book = this.books.find(b => b.id === id);
    if (!confirm(`Permanently remove "${book?.title ?? 'this book'}" from the library?`)) return;
    this.http.delete(this.APIUrl + 'DeleteBook?id=' + id).subscribe({
      next: () => {
        this.notify(`"${book?.title}" removed.`);
        this.refreshBooks();
      },
      error: () => { this.notify('Could not remove book.', true); }
    });
  }

  // ── Modal ─────────────────────────────────────────────────
  openAdd() {
    this.draft = EMPTY_BOOK();
    this.errs  = {};
    this.modal = { open: true, mode: 'add' };
  }

  openEdit(book: Book) {
    this.draft = { ...book };
    this.errs  = {};
    this.modal = { open: true, mode: 'edit', id: book.id };
  }

  closeModal() {
    this.modal = { open: false, mode: 'add' };
    this.saving = false;
  }

  // ── Filtering / Sorting ───────────────────────────────────
  filtered(): Book[] {
    let list = [...this.books];

    if (this.query.trim()) {
      const q = this.query.toLowerCase();
      list = list.filter(b =>
        b.title?.toLowerCase().includes(q)   ||
        b.author?.toLowerCase().includes(q)  ||
        b.isbn?.toLowerCase().includes(q)    ||
        b.publisher?.toLowerCase().includes(q)
      );
    }
    if (this.filterGenre)  list = list.filter(b => b.genre  === this.filterGenre);
    if (this.filterStatus) list = list.filter(b => b.status === this.filterStatus);

    list.sort((a: any, b: any) => {
      const av = (a[this.sortCol] ?? '').toString().toLowerCase();
      const bv = (b[this.sortCol] ?? '').toString().toLowerCase();
      return this.sortDir === 'asc'
        ? av.localeCompare(bv)
        : bv.localeCompare(av);
    });

    return list;
  }

  sort(col: string) {
    if (this.sortCol === col) {
      this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.sortCol = col;
      this.sortDir = 'asc';
    }
  }

  sortArrow(col: string): string {
    if (this.sortCol !== col) return '';
    return this.sortDir === 'asc' ? ' ↑' : ' ↓';
  }

  // ── Helpers ───────────────────────────────────────────────
  countByStatus(s: string): number {
    return this.books.filter(b => (b.status || 'Available') === s).length;
  }

  fmt(price: any): string {
    const n = parseFloat(price);
    return isNaN(n) ? '0.00' : n.toLocaleString('en-PH', {
      minimumFractionDigits: 2, maximumFractionDigits: 2
    });
  }

  spineColor(genre: string): string {
    const palette: Record<string, string> = {
      'Fiction':          '#8b5e3c', 'Non-Fiction':    '#3c6e8b',
      'Mystery':          '#5e3c8b', 'Thriller':       '#8b3c3c',
      'Romance':          '#8b3c6e', 'Science Fiction': '#3c8b7e',
      'Fantasy':          '#6e8b3c', 'Horror':         '#4a3c3c',
      'Biography':        '#8b7e3c', 'History':        '#6e5e3c',
      'Self-Help':        '#3c8b5e', 'Philosophy':     '#5e5e8b',
      'Science':          '#3c5e8b', 'Technology':     '#3c8b8b',
      'Children':         '#8b6e3c', 'Young Adult':    '#8b8b3c',
      'Poetry':           '#8b3c8b', 'Drama':          '#5e8b3c',
    };
    return palette[genre] ?? '#5a4f43';
  }

  statusKey(s: string): string {
    return (s || 'available').toLowerCase().replace(' ', '-');
  }

  // ── Validation ────────────────────────────────────────────
  private validate(): boolean {
    this.errs = {};
    if (!this.draft.title?.trim())  this.errs['title']  = 'Title is required.';
    if (!this.draft.author?.trim()) this.errs['author'] = 'Author is required.';
    return Object.keys(this.errs).length === 0;
  }

  clearErr(field: string) { delete this.errs[field]; }

  // ── Toast ─────────────────────────────────────────────────
  private notify(msg: string, err = false) {
    clearTimeout(this.toastTimer);
    this.toast = { show: true, msg, err };
    this.toastTimer = setTimeout(() => { this.toast.show = false; }, 3500);
  }
}
