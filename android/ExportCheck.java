package app.mahora.tracker;

import java.io.IOException;
import java.io.InputStream;

// A provider may refuse reads even after accepting a complete write. Distinguish
// that case from a known short, damaged or extended file. Never log its contents.
final class ExportCheck {
    interface Reader { InputStream open() throws IOException; }

    static String compare(Reader source, byte[] expected) {
        try (InputStream input = source.open()) {
            if (input == null) return "unchecked";
            byte[] buffer = new byte[16384];
            int offset = 0;
            while (offset < expected.length) {
                if (Thread.currentThread().isInterrupted()) return "unchecked";
                int count = input.read(buffer, 0, Math.min(buffer.length, expected.length - offset));
                if (count < 0) return "mismatch";
                if (count == 0) return "unchecked";
                for (int i = 0; i < count; i++)
                    if (expected[offset + i] != buffer[i]) return "mismatch";
                offset += count;
            }
            return input.read() == -1 ? "verified" : "mismatch";
        } catch (IOException | RuntimeException error) {
            return "unchecked";
        }
    }
}
