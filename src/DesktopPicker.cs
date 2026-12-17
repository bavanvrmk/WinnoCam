using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

sealed class DesktopPicker : Form
{
    readonly Bitmap snapshot;
    readonly Font label = new Font("Consolas", 11, FontStyle.Bold);
    Point pixel;
    public string Hex { get { return "#" + (snapshot.GetPixel(pixel.X, pixel.Y).ToArgb() & 0xffffff).ToString("X6"); } }

    public DesktopPicker()
    {
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        ShowInTaskbar = false;
        TopMost = true;
        DoubleBuffered = true;
        Cursor = Cursors.Cross;
#if TEST
        Bounds = new Rectangle(-5000, 0, 640, 480);
        snapshot = new Bitmap(Width, Height);
        using (var g = Graphics.FromImage(snapshot)) g.Clear(Color.FromArgb(212, 46, 63));
        Shown += delegate {
            MoveTo(new Point(320, 240));
            BeginInvoke(new Action(delegate { DialogResult = DialogResult.OK; }));
        };
#else
        Bounds = SystemInformation.VirtualScreen;
        snapshot = new Bitmap(Width, Height);
        using (var g = Graphics.FromImage(snapshot)) g.CopyFromScreen(Location, Point.Empty, Size);
        Shown += delegate { Activate(); MoveTo(PointToClient(Cursor.Position)); };
#endif
        MouseMove += (s, e) => MoveTo(e.Location);
        MouseDown += (s, e) => {
            MoveTo(e.Location);
            DialogResult = e.Button == MouseButtons.Left ? DialogResult.OK : DialogResult.Cancel;
        };
        Deactivate += delegate { if (Visible) DialogResult = DialogResult.Cancel; };
    }

    void MoveTo(Point p)
    {
        Invalidate(Loupe());
        pixel = new Point(Math.Max(0, Math.Min(Width - 1, p.X)), Math.Max(0, Math.Min(Height - 1, p.Y)));
        Invalidate(Loupe());
    }

    Rectangle Loupe()
    {
        var monitor = RectangleToClient(Screen.FromPoint(PointToScreen(pixel)).Bounds);
        return new Rectangle(pixel.X + (pixel.X + 172 > monitor.Right ? -172 : 20),
            pixel.Y + (pixel.Y + 204 > monitor.Bottom ? -204 : 20), 152, 184);
    }

    protected override void OnPaintBackground(PaintEventArgs e) {}
    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics;
        var r = Loupe();
        g.DrawImageUnscaled(snapshot, 0, 0);
        g.TranslateTransform(r.X, r.Y);
        g.FillRectangle(Brushes.White, 0, 0, 152, 184);
        g.FillRectangle(Brushes.Black, 1, 1, 150, 182);
        g.InterpolationMode = InterpolationMode.NearestNeighbor;
        g.PixelOffsetMode = PixelOffsetMode.Half;
        g.DrawImage(snapshot, new Rectangle(4, 4, 144, 144), pixel.X - 4, pixel.Y - 4, 9, 9, GraphicsUnit.Pixel);
        g.DrawRectangle(Pens.Black, 67, 67, 17, 17);
        g.DrawRectangle(Pens.White, 68, 68, 15, 15);
        using (var b = new SolidBrush(snapshot.GetPixel(pixel.X, pixel.Y))) g.FillRectangle(b, 20, 155, 20, 20);
        g.DrawString(Hex, label, Brushes.White, 49, 154);
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys key)
    {
        var p = pixel;
        switch (key) {
            case Keys.Escape: DialogResult = DialogResult.Cancel; return true;
            case Keys.Enter: DialogResult = DialogResult.OK; return true;
            case Keys.Left: p.X--; break;
            case Keys.Right: p.X++; break;
            case Keys.Up: p.Y--; break;
            case Keys.Down: p.Y++; break;
            default: return base.ProcessCmdKey(ref msg, key);
        }
        MoveTo(p);
        Cursor.Position = PointToScreen(pixel);
        return true;
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing) { snapshot.Dispose(); label.Dispose(); }
        base.Dispose(disposing);
    }
}
