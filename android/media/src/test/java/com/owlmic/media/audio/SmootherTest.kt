package com.owlmic.media.audio

import com.owlmic.media.audio.Smoother.Pull
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class SmootherTest {
    private var t = 0L
    private val s = Smoother(frameMs = 10, minMs = 20, maxMs = 80) { t }

    private fun frame(n: Int) = byteArrayOf(n.toByte())

    private fun pushOnTime(seq: Long) {
        t += 10
        s.push(seq, frame(seq.toInt()))
    }

    @Test
    fun fillsToTheTargetBeforePlayingThenPlaysInOrder() {
        pushOnTime(0)
        assertSame(Pull.Silence, s.pull())
        pushOnTime(1)
        assertArrayEquals(frame(0), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(1), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun aMissingFrameIsConcealedWithTheNextForFec() {
        for (seq in listOf(0L, 1L, 3L)) pushOnTime(seq)
        s.pull()
        s.pull()
        val lost = s.pull()
        assertTrue(lost is Pull.Lost)
        assertArrayEquals(frame(3), (lost as Pull.Lost).next)
        assertArrayEquals(frame(3), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun anEmptyBufferConcealsBrieflyThenRebuffers() {
        pushOnTime(0)
        pushOnTime(1)
        s.pull()
        s.pull()
        repeat(3) { assertNull((s.pull() as Pull.Lost).next) }
        assertSame(Pull.Silence, s.pull())
    }

    @Test
    fun aLatePacketForAPlayedSlotIsDropped() {
        pushOnTime(0)
        pushOnTime(1)
        s.pull()
        s.pull()
        s.push(0, frame(0))
        assertEquals(0, s.buffered())
    }

    @Test
    fun jitteryArrivalsRaiseTheTargetWithinBounds() {
        for (seq in 0L until 60L) {
            t += if (seq % 2 == 0L) 2 else 40
            s.push(seq, frame(0))
        }
        assertTrue(s.targetMs in 40..80)
        for (seq in 60L until 200L) {
            t += 500
            s.push(seq, frame(0))
        }
        assertEquals(80, s.targetMs)
    }

    @Test
    fun runningFarAboveTargetSkipsAFrame() {
        for (seq in 0L until 10L) pushOnTime(seq)
        // 10 frames buffered against a 20 ms target: the first pull skips one to catch up.
        assertArrayEquals(frame(1), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun seqNumbersWrapWithoutReordering() {
        pushOnTime(0xFFFFFFFFL)
        pushOnTime(0)
        assertArrayEquals(frame(0xFF), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(0), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun aPacketTooFarAheadDropsWhatItCannotWaitFor() {
        pushOnTime(0)
        pushOnTime(1)
        s.pull()
        // A burst after a long stall: 200 frames on, far past what the buffer holds.
        pushOnTime(201)
        assertEquals(1, s.buffered())
        // Everything before it is lost; the gap is concealed until it plays.
        assertTrue(s.pull() is Pull.Lost)
    }

    @Test
    fun latePacketsAfterAnUnderrunAreNotReplayed() {
        pushOnTime(0)
        pushOnTime(1)
        assertArrayEquals(frame(0), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(1), (s.pull() as Pull.Frame).data)
        // 4 pulls past empty drop playing back to false and advance next past 2..5.
        repeat(3) { assertTrue(s.pull() is Pull.Lost) }
        assertSame(Pull.Silence, s.pull())
        // Stale packet 2 arrives late after underrun, followed by fresh 6 and 7.
        pushOnTime(2)
        pushOnTime(6)
        pushOnTime(7)
        assertArrayEquals(frame(6), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(7), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun driftResamplerAdjustsRateSmoothlyAndFadesWithoutClicking() {
        val r = StereoDriftResampler(2)
        r.ensurePlaying()
        val fast = r.stepFor(bufferedMs = 60f, targetMs = 20f, frameMs = 10)
        assertTrue(fast > 1.0 && fast <= 1.005)
        r.reset()
        r.ensurePlaying()
        val slow = r.stepFor(bufferedMs = 5f, targetMs = 20f, frameMs = 10)
        assertTrue(slow < 1.0 && slow >= 0.995)

        val input = ShortArray(480 * 2) { 10_000 }
        val out = ShortArray(500 * 2)
        val written = r.resample(input, 480, out, fast)
        assertTrue(written in 475..485)
        // Fade-in starts near zero on first sample.
        assertEquals(0, out[0].toInt())
        val tail = r.fadeOutTail(out)
        assertEquals(120, tail)
        assertEquals(0, out[(tail - 1) * 2].toInt())
        // Subsequent fade-out does not re-emit audio.
        assertEquals(0, r.fadeOutTail(out))
    }

    @Test
    fun awaitNextWaitsUntilExpectedFrameArrivesEvenWithGap() {
        pushOnTime(0)
        pushOnTime(1)
        assertTrue(s.pull() is Pull.Frame)
        assertTrue(s.pull() is Pull.Frame)
        assertEquals(0, s.buffered())
        assertTrue(!s.nextReady())
        assertTrue(!s.awaitNext(1))
        // A newer frame out-of-order does not satisfy nextReady for slot 2.
        pushOnTime(3)
        assertTrue(!s.nextReady())
        pushOnTime(2)
        assertTrue(s.nextReady())
        assertTrue(s.awaitNext(1))
        assertArrayEquals(frame(2), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(3), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun largeBurstDropsExcessOnceInsteadOfAlternatingFrames() {
        for (seq in 0L until 20L) pushOnTime(seq)
        // 20 frames (200 ms) against maxMs=80 jumps once to <= 80 ms remaining, then plays consecutively.
        val first = (s.pull() as Pull.Frame).data[0].toInt()
        val second = (s.pull() as Pull.Frame).data[0].toInt()
        val third = (s.pull() as Pull.Frame).data[0].toInt()
        assertTrue(first >= 10)
        assertEquals(first + 1, second)
        assertEquals(second + 1, third)
    }

    @Test
    fun longGapBehindBufferedPacketRebuffersInsteadOfEndlessConcealment() {
        pushOnTime(0)
        pushOnTime(1)
        assertTrue(s.pull() is Pull.Frame)
        assertTrue(s.pull() is Pull.Frame)
        pushOnTime(30)
        repeat(3) { assertTrue(s.pull() is Pull.Lost) }
        assertSame(Pull.Silence, s.pull())
        // Rebuffering starts cleanly at the queued packet 30 once targetMs is reached.
        pushOnTime(31)
        assertArrayEquals(frame(30), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(31), (s.pull() as Pull.Frame).data)
    }

    @Test
    fun rareWifiStallWithinWindowRaisesTargetMs() {
        for (seq in 0L until 100L) {
            t += if (seq == 50L) 70 else 10
            s.push(seq, frame(0))
        }
        assertTrue("expected targetMs raised above 20, got ${s.targetMs}", s.targetMs > 20)
    }

    @Test
    fun simulatedWifiStallsBurstsReorderingAndLossNeverTriggersAlternatingSkips() {
        val wifi = Smoother(frameMs = 10, minMs = 40, maxMs = 140) { t }
        val played = mutableListOf<Int>()
        var concealed = 0
        var silences = 0
        val pendingBurst = mutableListOf<Pair<Long, ByteArray>>()
        var nextSendTime = 0L

        for (seq in 0L until 500L) {
            // Every 100 frames simulate a 70 ms Wi-Fi radio stall where packets queue and burst together.
            val stall = (seq % 100L) in 40L..46L
            // Drop ~2% of packets.
            val dropped = (seq % 53L) == 25L
            nextSendTime += 10L
            if (!dropped) {
                pendingBurst += seq to ByteArray(1) { (seq and 0xFF).toByte() }
            }
            if (!stall) {
                // Swap adjacent pair occasionally to mimic UDP reordering.
                if (pendingBurst.size >= 2 && (seq % 37L) == 0L) {
                    val last = pendingBurst.removeAt(pendingBurst.lastIndex)
                    val prev = pendingBurst.removeAt(pendingBurst.lastIndex)
                    pendingBurst += last
                    pendingBurst += prev
                }
                t = nextSendTime
                for ((pSeq, data) in pendingBurst) {
                    wifi.push(pSeq, data)
                }
                pendingBurst.clear()
                when (val p = wifi.pull()) {
                    is Pull.Frame -> played += p.data[0].toInt() and 0xFF
                    is Pull.Lost -> concealed++
                    Pull.Silence -> silences++
                }
            } else {
                t = nextSendTime
                if (wifi.nextReady()) {
                    when (val p = wifi.pull()) {
                        is Pull.Frame -> played += p.data[0].toInt() and 0xFF
                        is Pull.Lost -> concealed++
                        Pull.Silence -> silences++
                    }
                }
            }
        }
        // Drain remaining buffered frames.
        repeat(30) {
            when (val p = wifi.pull()) {
                is Pull.Frame -> played += p.data[0].toInt() and 0xFF
                is Pull.Lost -> concealed++
                Pull.Silence -> silences++
            }
        }

        assertTrue("expected most frames played, got ${played.size}", played.size > 400)
        assertTrue("expected targetMs adapted above 40, got ${wifi.targetMs}", wifi.targetMs > 40)
        // Verify we never fall into alternating 2x frame-skipping (consecutive deltas of 2).
        var consecutiveDoubleSkips = 0
        for (i in 1 until played.size) {
            val delta = (played[i] - played[i - 1]) and 0xFF
            if (delta == 2) {
                consecutiveDoubleSkips++
                assertTrue("detected 2x alternating frame skip", consecutiveDoubleSkips < 3)
            } else {
                consecutiveDoubleSkips = 0
            }
        }
    }

    @Test
    fun burstAcrossSequenceWrapJumpsCleanlyWithoutCorruption() {
        val start = 0xFFFFFFFAL
        for (i in 0L until 20L) {
            t += 10
            s.push((start + i) and 0xFFFFFFFFL, frame(i.toInt()))
        }
        val first = (s.pull() as Pull.Frame).data[0].toInt()
        val second = (s.pull() as Pull.Frame).data[0].toInt()
        assertEquals(first + 1, second)
    }

    @Test
    fun bluetooth20msFramesBuffer40msAndPlayInOrder() {
        val bt = Smoother(frameMs = 20, minMs = 40, maxMs = 140) { t }
        t += 20
        bt.push(0, frame(0))
        assertSame(Pull.Silence, bt.pull())
        t += 20
        bt.push(1, frame(1))
        assertArrayEquals(frame(0), (bt.pull() as Pull.Frame).data)
        assertArrayEquals(frame(1), (bt.pull() as Pull.Frame).data)
    }

    @Test
    fun duplicatePacketsDoNotCorruptBufferCount() {
        pushOnTime(0)
        pushOnTime(1)
        pushOnTime(1)
        assertEquals(2, s.buffered())
        assertArrayEquals(frame(0), (s.pull() as Pull.Frame).data)
        assertArrayEquals(frame(1), (s.pull() as Pull.Frame).data)
        assertEquals(0, s.buffered())
    }
}
