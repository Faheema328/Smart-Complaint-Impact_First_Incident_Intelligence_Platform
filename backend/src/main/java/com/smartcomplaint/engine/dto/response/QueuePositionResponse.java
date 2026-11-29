package com.smartcomplaint.engine.dto.response;

public class QueuePositionResponse {
    private int heapPosition; // 1-indexed heap rank
    private int arrayIndex;   // 0-indexed internal array index
    private int queueSize;
    private boolean positionChanged;
    private double highestPriorityScore;

    public QueuePositionResponse() {}

    public QueuePositionResponse(int heapPosition, int arrayIndex, int queueSize, boolean positionChanged, double highestPriorityScore) {
        this.heapPosition = heapPosition;
        this.arrayIndex = arrayIndex;
        this.queueSize = queueSize;
        this.positionChanged = positionChanged;
        this.highestPriorityScore = highestPriorityScore;
    }

    public int getHeapPosition() { return heapPosition; }
    public void setHeapPosition(int heapPosition) { this.heapPosition = heapPosition; }

    public int getArrayIndex() { return arrayIndex; }
    public void setArrayIndex(int arrayIndex) { this.arrayIndex = arrayIndex; }

    public int getQueueSize() { return queueSize; }
    public void setQueueSize(int queueSize) { this.queueSize = queueSize; }

    public boolean isPositionChanged() { return positionChanged; }
    public void setPositionChanged(boolean positionChanged) { this.positionChanged = positionChanged; }

    public double getHighestPriorityScore() { return highestPriorityScore; }
    public void setHighestPriorityScore(double highestPriorityScore) { this.highestPriorityScore = highestPriorityScore; }
}
