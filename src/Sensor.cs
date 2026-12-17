using System;
using Windows.Devices.Sensors;

// Windows may expose illuminance alone, or illuminance with CIE xy.
sealed class Sensor : IDisposable
{
    LightSensor device;
    long last;
    public uint Interval { get; private set; }
    public bool Available { get { return device != null; } }

    public Sensor()
    {
        try {
            device = LightSensor.GetDefault();
            if (device == null) return;
            Interval = Math.Max(32u, device.MinimumReportInterval);
            device.ReportInterval = Interval;
            try {
                device.ReportThreshold.LuxPercentage = 0;
                device.ReportThreshold.AbsoluteLux = 0;
            } catch (Exception) { /* Some drivers have fixed thresholds. */ }
        } catch (Exception) { Dispose(); }
    }

    public object Poll()
    {
        if (!Available) return null;
        try {
            var reading = device.GetCurrentReading();
            if (reading == null || reading.Timestamp.UtcTicks == last) return null;
            last = reading.Timestamp.UtcTicks;
            double lux = reading.IlluminanceInLux;
            if (!(lux >= 0 && lux < 1e8)) return null;
            double x = 0, y = 0;
            try {
                var property = typeof(LightSensorReading).GetProperty("Chromaticity");
                if (property != null) {
                    var xy = property.GetValue(reading, null);
                    x = (double)xy.GetType().GetField("X").GetValue(xy);
                    y = (double)xy.GetType().GetField("Y").GetValue(xy);
                }
            } catch (Exception) { /* Lux-only device. */ }
            bool valid = x > 0 && y > 0 && x + y <= 1;
            return new { type = "sensor", lux, x = valid ? x : 0, y = valid ? y : 0,
                age = Math.Max(0, (DateTimeOffset.UtcNow - reading.Timestamp).TotalMilliseconds) };
        } catch (Exception) {
            Dispose();
            return new { type = "unavailable" };
        }
    }

    public void Dispose()
    {
        if (device != null) {
            try { device.ReportInterval = 0; } catch (Exception) {}
            device = null;
        }
    }
}
