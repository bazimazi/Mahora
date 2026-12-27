package app.mahora.tracker;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public final class ExportCheckTest {
    private static void expect(String outcome, ExportCheck.Reader reader, byte[] bytes) {
        String actual = ExportCheck.compare(reader, bytes);
        if (!outcome.equals(actual)) throw new AssertionError(outcome + " expected, got " + actual);
    }

    public static void main(String[] args) {
        byte[] expected = "Synthetic • نمونه".repeat(2200).getBytes(StandardCharsets.UTF_8);
        expect("verified", () -> new ByteArrayInputStream(expected), expected);
        expect("verified", () -> new ByteArrayInputStream(expected) {
            public int read(byte[] b, int off, int len) { return super.read(b, off, Math.min(7, len)); }
        }, expected);
        for (int length : new int[]{0, 16384, expected.length-1, expected.length+1})
            expect("mismatch", () -> new ByteArrayInputStream(Arrays.copyOf(expected, length)), expected);
        byte[] changed = expected.clone();
        changed[16384]++;
        expect("mismatch", () -> new ByteArrayInputStream(changed), expected);
        expect("unchecked", () -> null, expected);
        expect("unchecked", () -> { throw new SecurityException(); }, expected);
        expect("unchecked", () -> new InputStream() {
            public int read() throws IOException { throw new IOException(); }
        }, expected);
        expect("unchecked", () -> new ByteArrayInputStream(expected) {
            public void close() throws IOException { throw new IOException(); }
        }, expected);
        System.out.println("PASS provider comparison, short reads, truncation, changed bytes, extra bytes, read and close failures");
    }
}
